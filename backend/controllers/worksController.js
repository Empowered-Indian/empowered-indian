const { WorksCompleted, WorksRecommended, MP, Expenditure } = require('../models')
const { getLsTermSelection } = require('../utils/lsTerm')
const { ObjectId } = require('mongodb')
const { escapeRegex, validatePagination } = require('../utils/validators')
const { buildStateMatch, getKnownStates } = require('../utils/stateFilter')
const {
  parseBooleanParam,
  buildYearRange,
  buildCostRange,
  buildSearchFilter,
  resolveSort,
  allowedSortList,
  COMPLETED_SORT_FIELDS,
  RECOMMENDED_SORT_FIELDS,
  paymentLookupStages,
  attachPayments,
} = require('../utils/worksQuery')

const AGGREGATION_DEADLINE_MS = 15000
const SUMMARY_DEADLINE_MS = 5000

const isTimeout = error => error?.code === 50 || error?.codeName === 'MaxTimeMSExpired'

const badRequest = (res, error) => res.status(400).json({ success: false, error })

/**
 * House / Lok Sabha term gate shared by the works endpoints. Without an
 * explicit house, Rajya Sabha works are combined with the selected (default)
 * Lok Sabha term, the same default the summary endpoints use.
 */
const buildHouseGate = req => {
  const lsSel = getLsTermSelection(req)
  const lsTerm = lsSel === 'both' ? { $in: [17, 18] } : parseInt(lsSel, 10)
  const house = req.query.house
  if (house === 'Lok Sabha') return { house: 'Lok Sabha', lsTerm }
  if (house === 'Rajya Sabha') return { house: 'Rajya Sabha' }
  return { $or: [{ house: 'Rajya Sabha' }, { house: 'Lok Sabha', lsTerm }] }
}

/**
 * Build the $match for the completed / recommended works listings from the
 * request filters. All filters are expressed on stored fields so they run
 * before sorting and paging. Returns { match } or { error } for bad input.
 */
const buildWorksMatch = async (req, { amountField, dateField }) => {
  const { mp_id, state, constituency, district, category, year, min_cost, max_cost, search } =
    req.query
  const conditions = [buildHouseGate(req)]

  if (mp_id) {
    try {
      const mp = await MP.findById(mp_id)
      if (mp) conditions.push({ mpName: mp.name })
    } catch {
      // Not a valid ObjectId: treat it as an MP name
      conditions.push({ mpName: mp_id })
    }
  }

  const stateMatch = await buildStateMatch(state)
  if (stateMatch !== undefined) conditions.push({ state: stateMatch })

  const cTrim = typeof constituency === 'string' ? constituency.trim() : ''
  const dTrim = typeof district === 'string' ? district.trim() : ''
  if (cTrim && dTrim && cTrim.toLowerCase() !== dTrim.toLowerCase()) {
    conditions.push({ constituency: { $in: [cTrim, dTrim] } })
  } else if (cTrim || dTrim) {
    // district maps to constituency
    conditions.push({ constituency: cTrim || dTrim })
  }

  if (typeof category === 'string' && category.trim()) {
    conditions.push({ workCategory: new RegExp(escapeRegex(category.trim()), 'i') })
  }

  const yearRange = buildYearRange(year)
  if (yearRange === null) return { error: 'Invalid year' }
  if (yearRange) conditions.push({ [dateField]: yearRange })

  const costRange = buildCostRange(min_cost, max_cost)
  if (costRange === null) return { error: 'min_cost and max_cost must be non-negative numbers' }
  if (costRange) conditions.push({ [amountField]: costRange })

  const searchFilter = buildSearchFilter(search)
  if (searchFilter) conditions.push(searchFilter)

  return { match: { $and: conditions } }
}

const echoFilters = query => {
  const { mp_id, state, constituency, district, category, year, min_cost, max_cost, search } = query
  return { mp_id, state, constituency, district, category, year, min_cost, max_cost, search }
}

const buildPagination = (page, limit, totalCount) => ({
  currentPage: page,
  totalPages: Math.ceil(totalCount / limit),
  totalCount,
  hasNext: page * limit < totalCount,
  hasPrev: page > 1,
})

const COMPLETED_PROJECTION = {
  // Backward-compatible mapping to support old/new field names
  work_id: { $ifNull: ['$workId', '$work_id'] },
  work_description: { $ifNull: ['$workDescription', '$work_description'] },
  work_description_hi: { $ifNull: ['$workDescription', '$work_description'] },
  category: { $ifNull: ['$workCategory', '$category'] },
  category_hi: { $ifNull: ['$workCategory', '$category'] },
  cost: { $toDouble: { $ifNull: ['$finalAmount', '$cost'] } },
  completion_date: { $ifNull: ['$completedDate', '$completion_date'] },
  completion_year: {
    $cond: [
      { $ne: ['$completedDate', null] },
      { $year: '$completedDate' },
      {
        $cond: [
          {
            $and: [
              { $ne: ['$completion_date', null] },
              { $eq: [{ $type: '$completion_date' }, 'date'] },
            ],
          },
          { $year: '$completion_date' },
          null,
        ],
      },
    ],
  },
  location: { $ifNull: ['$ida', '$location'] },
  location_hi: { $ifNull: ['$ida', '$location'] },
  district: { $ifNull: ['$constituency', '$district'] },
  district_hi: { $ifNull: ['$constituency', '$district'] },
  state: 1,
  state_hi: '$state',
  beneficiaries: { $toDouble: { $ifNull: ['$beneficiaries', 0] } },
  mp_details: {
    name: '$mpName',
    name_hi: '$mpName',
    constituency: '$constituency',
    party: '$house',
  },
}

// GET /api/works/completed - Completed works with filters
const getCompletedWorks = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, sort } = req.query
    const { page: safePage, limit: safeLimit, skip } = validatePagination(page, limit)

    const sortConfig = resolveSort(sort, COMPLETED_SORT_FIELDS, '-completedDate')
    if (!sortConfig) {
      return badRequest(
        res,
        `Invalid sort field. Allowed: ${allowedSortList(COMPLETED_SORT_FIELDS)}`
      )
    }

    const { match, error } = await buildWorksMatch(req, {
      amountField: 'finalAmount',
      dateField: 'completedDate',
    })
    if (error) return badRequest(res, error)

    const [completedWorks, totalCount, summaryArr] = await Promise.all([
      WorksCompleted.aggregate([
        { $match: match },
        { $sort: sortConfig },
        { $skip: skip },
        { $limit: safeLimit },
        { $project: COMPLETED_PROJECTION },
      ]).option({ maxTimeMS: AGGREGATION_DEADLINE_MS }),
      WorksCompleted.countDocuments(match).maxTimeMS(AGGREGATION_DEADLINE_MS),
      WorksCompleted.aggregate([
        { $match: match },
        {
          $group: {
            _id: null,
            totalCost: { $sum: { $toDouble: { $ifNull: ['$finalAmount', '$cost'] } } },
            avgCost: { $avg: { $toDouble: { $ifNull: ['$finalAmount', '$cost'] } } },
            totalWorks: { $sum: 1 },
            uniqueCategories: { $addToSet: { $ifNull: ['$workCategory', '$category'] } },
            uniqueDistricts: { $addToSet: { $ifNull: ['$constituency', '$district'] } },
            totalBeneficiaries: { $sum: { $toDouble: { $ifNull: ['$beneficiaries', 0] } } },
            avgBeneficiaries: { $avg: { $toDouble: { $ifNull: ['$beneficiaries', 0] } } },
          },
        },
      ]).option({ maxTimeMS: AGGREGATION_DEADLINE_MS }),
    ])
    const [summary] = summaryArr

    res.json({
      success: true,
      data: {
        completedWorks,
        pagination: buildPagination(safePage, safeLimit, totalCount),
        summary: summary || {
          totalCost: 0,
          avgCost: 0,
          totalWorks: 0,
          uniqueCategories: [],
          uniqueDistricts: [],
          totalBeneficiaries: 0,
        },
        filters: echoFilters(req.query),
        lastUpdated: new Date().toISOString(),
      },
    })
  } catch (error) {
    if (isTimeout(error)) {
      return res.status(503).json({
        success: false,
        error: 'This works query is too broad. Add a state, constituency, MP, or category filter.',
      })
    }
    next(error)
  }
}

const RECOMMENDED_PROJECTION = {
  house: 1,
  lsTerm: 1,
  work_description: { $ifNull: ['$workDescription', '$work_description'] },
  work_description_hi: { $ifNull: ['$workDescription', '$work_description'] },
  category: { $ifNull: ['$workCategory', '$category'] },
  category_hi: { $ifNull: ['$workCategory', '$category'] },
  estimated_cost: { $toDouble: { $ifNull: ['$recommendedAmount', '$estimated_cost'] } },
  recommended_date: { $ifNull: ['$recommendationDate', '$recommended_date'] },
  recommended_year: {
    $year: { $ifNull: ['$recommendationDate', { $toDate: '$recommended_date' }] },
  },
  status: { $ifNull: ['$status', 'Recommended'] },
  status_hi: { $ifNull: ['$status', 'Recommended'] },
  location: { $ifNull: ['$ida', '$location'] },
  location_hi: { $ifNull: ['$ida', '$location'] },
  district: { $ifNull: ['$constituency', '$district'] },
  district_hi: { $ifNull: ['$constituency', '$district'] },
  state: 1,
  state_hi: '$state',
  expected_beneficiaries: { $toDouble: { $ifNull: ['$expected_beneficiaries', 0] } },
  priority: 1,
  mp_details: {
    name: '$mpName',
    name_hi: '$mpName',
    constituency: '$constituency',
    party: '$house',
  },
  workId: 1,
}

// Summary + status distribution over the filtered recommended works, in one pass.
const recommendedSummaryFacet = {
  summary: [
    {
      $group: {
        _id: null,
        totalEstimatedCost: { $sum: { $toDouble: { $ifNull: ['$recommendedAmount', 0] } } },
        avgEstimatedCost: { $avg: { $toDouble: { $ifNull: ['$recommendedAmount', 0] } } },
        totalWorks: { $sum: 1 },
        uniqueCategories: { $addToSet: '$workCategory' },
        uniqueDistricts: { $addToSet: '$constituency' },
        totalExpectedBeneficiaries: {
          $sum: { $toDouble: { $ifNull: ['$expected_beneficiaries', 0] } },
        },
      },
    },
  ],
  statusDistribution: [
    {
      $group: {
        _id: { $ifNull: ['$status', 'Recommended'] },
        count: { $sum: 1 },
        totalCost: { $sum: { $toDouble: { $ifNull: ['$recommendedAmount', 0] } } },
      },
    },
  ],
}

const EMPTY_RECOMMENDED_SUMMARY = {
  totalEstimatedCost: 0,
  avgEstimatedCost: 0,
  totalWorks: 0,
  uniqueCategories: [],
  uniqueDistricts: [],
  statusDistribution: [],
  totalExpectedBeneficiaries: 0,
}

// GET /api/works/recommended - Recommended works with filters
const getRecommendedWorks = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, sort, year, category, search, status } = req.query
    const { page: safePage, limit: safeLimit, skip } = validatePagination(page, limit)
    const hasPayments = parseBooleanParam(req.query.has_payments)
    if (hasPayments === null) return badRequest(res, 'has_payments must be true or false')

    const sortConfig = resolveSort(sort, RECOMMENDED_SORT_FIELDS, '-recommendationDate')
    if (!sortConfig) {
      return badRequest(
        res,
        `Invalid sort field. Allowed: ${allowedSortList(RECOMMENDED_SORT_FIELDS)}`
      )
    }

    const built = await buildWorksMatch(req, {
      amountField: 'recommendedAmount',
      dateField: 'recommendationDate',
    })
    if (built.error) return badRequest(res, built.error)

    // isCompleted is set by the sync for every recommendation that also appears
    // in works_completed (same house, term, state and workId); collections are
    // swapped in together, so the flag is always consistent with works_completed.
    // Legacy snapshots physically excluded completed recommendations, so a
    // missing flag also means outstanding.
    const conditions = [...built.match.$and, { isCompleted: { $ne: true } }]
    if (typeof status === 'string' && status.trim()) conditions.push({ status })
    const match = { $and: conditions }

    const filters = { ...echoFilters(req.query), status, has_payments: hasPayments }

    // Small unfiltered pages (dashboard widgets) skip the summary aggregation.
    const fastPath = hasPayments === undefined && !year && !category && !search && safeLimit <= 5
    if (fastPath) {
      const [quickDocs, totalsArr] = await Promise.all([
        WorksRecommended.aggregate([
          { $match: match },
          { $sort: sortConfig },
          { $skip: skip },
          { $limit: safeLimit },
          {
            $project: {
              house: 1,
              lsTerm: 1,
              workDescription: 1,
              workCategory: 1,
              recommendedAmount: 1,
              recommendationDate: 1,
              ida: 1,
              constituency: 1,
              state: 1,
              expected_beneficiaries: 1,
              priority: 1,
              mpName: 1,
              workId: 1,
            },
          },
        ]).option({ maxTimeMS: AGGREGATION_DEADLINE_MS }),
        WorksRecommended.aggregate([
          { $match: match },
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              totalEstimatedCost: { $sum: { $toDouble: { $ifNull: ['$recommendedAmount', 0] } } },
            },
          },
        ]).option({ maxTimeMS: AGGREGATION_DEADLINE_MS }),
      ])
      const totals = totalsArr[0] || { total: 0, totalEstimatedCost: 0 }

      const pageItems = quickDocs.map(doc => ({
        house: doc.house,
        lsTerm: doc.lsTerm,
        work_description: doc.workDescription,
        work_description_hi: doc.workDescription,
        category: doc.workCategory,
        category_hi: doc.workCategory,
        estimated_cost: doc.recommendedAmount,
        recommended_date: doc.recommendationDate,
        recommended_year: doc.recommendationDate
          ? new Date(doc.recommendationDate).getFullYear()
          : undefined,
        status: 'Recommended',
        status_hi: 'Recommended',
        location: doc.ida,
        location_hi: doc.ida,
        district: doc.constituency,
        district_hi: doc.constituency,
        state: doc.state,
        state_hi: doc.state,
        expected_beneficiaries: doc.expected_beneficiaries || 0,
        priority: doc.priority,
        mp_details: {
          name: doc.mpName,
          name_hi: doc.mpName,
          constituency: doc.constituency,
          party: doc.house,
        },
        workId: doc.workId,
        hasPayments: false,
        totalPaid: 0,
        paymentCount: 0,
      }))

      return res.json({
        success: true,
        data: {
          recommendedWorks: pageItems,
          pagination: buildPagination(safePage, safeLimit, totals.total),
          summary: {
            totalEstimatedCost: totals.totalEstimatedCost,
            avgEstimatedCost: totals.total ? totals.totalEstimatedCost / totals.total : 0,
            totalWorks: totals.total,
            uniqueCategories: [],
            uniqueDistricts: [],
            statusDistribution: [],
          },
          filters,
          lastUpdated: new Date().toISOString(),
        },
      })
    }

    let recommendedWorks
    let totalCount
    let summary
    let statusDistribution = []

    if (hasPayments !== undefined) {
      // The payment filter needs the expenditures join before paging, so do the
      // join once and derive rows, count and summary from it.
      const [result] = await WorksRecommended.aggregate([
        { $match: match },
        ...paymentLookupStages(),
        { $match: { hasPayments } },
        {
          $facet: {
            rows: [
              { $sort: sortConfig },
              { $skip: skip },
              { $limit: safeLimit },
              {
                $project: {
                  ...RECOMMENDED_PROJECTION,
                  hasPayments: 1,
                  totalPaid: 1,
                  paymentCount: 1,
                },
              },
            ],
            count: [{ $count: 'total' }],
            ...recommendedSummaryFacet,
          },
        },
      ]).option({ allowDiskUse: true, maxTimeMS: AGGREGATION_DEADLINE_MS })
      recommendedWorks = result.rows
      totalCount = result.count[0]?.total || 0
      summary = result.summary[0]
      statusDistribution = result.statusDistribution
    } else {
      const [rows, count, summaryResult] = await Promise.all([
        WorksRecommended.aggregate([
          { $match: match },
          { $sort: sortConfig },
          { $skip: skip },
          { $limit: safeLimit },
          { $project: RECOMMENDED_PROJECTION },
        ]).option({ allowDiskUse: true, maxTimeMS: AGGREGATION_DEADLINE_MS }),
        WorksRecommended.countDocuments(match).maxTimeMS(AGGREGATION_DEADLINE_MS),
        // The summary is best-effort: a very broad query still gets its rows.
        WorksRecommended.aggregate([{ $match: match }, { $facet: recommendedSummaryFacet }])
          .option({ allowDiskUse: true, maxTimeMS: SUMMARY_DEADLINE_MS })
          .catch(() => []),
      ])
      recommendedWorks = await attachPayments(rows)
      totalCount = count
      summary = summaryResult[0]?.summary?.[0]
      statusDistribution = summaryResult[0]?.statusDistribution || []
    }

    res.json({
      success: true,
      data: {
        recommendedWorks,
        pagination: buildPagination(safePage, safeLimit, totalCount),
        summary: summary ? { ...summary, statusDistribution } : EMPTY_RECOMMENDED_SUMMARY,
        filters,
        lastUpdated: new Date().toISOString(),
      },
    })
  } catch (error) {
    if (isTimeout(error)) {
      return res.status(503).json({
        success: false,
        error: 'This works query is too broad. Add a state, constituency, MP, or category filter.',
      })
    }
    next(error)
  }
}

// GET /api/works/constituencies - Get all unique constituencies
const getConstituencies = async (req, res, next) => {
  try {
    const { state, house } = req.query
    if (house !== undefined && !['Lok Sabha', 'Rajya Sabha', 'Both Houses'].includes(house)) {
      return badRequest(res, 'house must be Lok Sabha, Rajya Sabha or Both Houses')
    }

    // Same house / term default as the other works and summary endpoints.
    const conditions = [buildHouseGate(req)]
    const stateMatch = await buildStateMatch(state)
    if (stateMatch !== undefined) conditions.push({ state: stateMatch })
    const match = { $and: conditions }

    const groupStages = amountField => [
      {
        $group: {
          _id: { constituency: '$constituency', state: '$state' },
          projectCount: { $sum: 1 },
          totalAmount: { $sum: { $toDouble: { $ifNull: [`$${amountField}`, 0] } } },
        },
      },
    ]

    // Completed works plus recommendations that have not been completed yet
    // (isCompleted is maintained by the sync; see getRecommendedWorks).
    const [completedConstituencies, recommendedConstituencies, states] = await Promise.all([
      WorksCompleted.aggregate([{ $match: match }, ...groupStages('finalAmount')]).option({
        maxTimeMS: AGGREGATION_DEADLINE_MS,
      }),
      WorksRecommended.aggregate([
        { $match: { $and: [...conditions, { isCompleted: { $ne: true } }] } },
        ...groupStages('recommendedAmount'),
      ]).option({ maxTimeMS: AGGREGATION_DEADLINE_MS }),
      getKnownStates(),
    ])

    // Merge completed and outstanding recommended counts per constituency
    const constituencyMap = new Map()
    for (const c of [...completedConstituencies, ...recommendedConstituencies]) {
      const { constituency, state: cState } = c._id
      const key = `${constituency}|${cState}`
      const existing = constituencyMap.get(key)
      if (existing) {
        existing.projectCount += c.projectCount
        existing.totalAmount += c.totalAmount
      } else {
        constituencyMap.set(key, {
          constituency,
          state: cState,
          projectCount: c.projectCount,
          totalAmount: c.totalAmount,
        })
      }
    }

    const constituencies = Array.from(constituencyMap.values())
      .map(c => ({ ...c, totalAmount: Math.round(c.totalAmount * 100) / 100 }))
      .sort((a, b) => String(a.constituency ?? '').localeCompare(String(b.constituency ?? '')))

    res.json({
      success: true,
      data: {
        constituencies,
        states,
        totalConstituencies: constituencies.length,
        totalStates: states.length,
      },
      lastUpdated: new Date().toISOString(),
    })
  } catch (error) {
    next(error)
  }
}

// GET /api/works/categories - Get work categories for both completed and recommended
const getWorkCategories = async (req, res, next) => {
  try {
    const { state, house } = req.query
    const lsSel = getLsTermSelection(req)
    const matchStage = {}
    const stateMatch = await buildStateMatch(state)
    if (stateMatch !== undefined) matchStage.state = stateMatch
    if (house === 'Lok Sabha') {
      Object.assign(
        matchStage,
        { house: 'Lok Sabha' },
        lsSel === 'both' ? { lsTerm: { $in: [17, 18] } } : { lsTerm: parseInt(lsSel, 10) }
      )
    } else if (house === 'Rajya Sabha') {
      Object.assign(matchStage, { house: 'Rajya Sabha' })
    }

    const [completedCategories, recommendedCategories] = await Promise.all([
      WorksCompleted.aggregate([
        ...(Object.keys(matchStage).length > 0 ? [{ $match: matchStage }] : []),
        {
          $project: {
            category: { $ifNull: ['$workCategory', '$category'] },
            cost: { $toDouble: { $ifNull: ['$finalAmount', '$cost'] } },
          },
        },
        {
          $group: {
            _id: '$category',
            totalCost: { $sum: '$cost' },
            workCount: { $sum: 1 },
            avgCost: { $avg: '$cost' },
          },
        },
        {
          $project: {
            category: '$_id',
            category_hi: '$_id', // Placeholder
            totalCost: { $round: ['$totalCost', 2] },
            workCount: 1,
            avgCost: { $round: ['$avgCost', 2] },
          },
        },
        { $sort: { totalCost: -1 } },
      ]),
      WorksRecommended.aggregate([
        ...(Object.keys(matchStage).length > 0 ? [{ $match: matchStage }] : []),
        { $match: { isCompleted: { $ne: true } } },
        {
          $project: {
            category: { $ifNull: ['$workCategory', '$category'] },
            estimated_cost: { $toDouble: { $ifNull: ['$recommendedAmount', '$estimated_cost'] } },
          },
        },
        {
          $group: {
            _id: '$category',
            totalEstimatedCost: { $sum: '$estimated_cost' },
            workCount: { $sum: 1 },
            avgEstimatedCost: { $avg: '$estimated_cost' },
          },
        },
        {
          $project: {
            category: '$_id',
            category_hi: '$_id', // Placeholder
            totalEstimatedCost: { $round: ['$totalEstimatedCost', 2] },
            workCount: 1,
            avgEstimatedCost: { $round: ['$avgEstimatedCost', 2] },
          },
        },
        { $sort: { totalEstimatedCost: -1 } },
      ]),
    ])

    res.json({
      success: true,
      data: {
        completed: {
          categories: completedCategories,
          totalCategories: completedCategories.length,
        },
        recommended: {
          categories: recommendedCategories,
          totalCategories: recommendedCategories.length,
        },
        lastUpdated: new Date().toISOString(),
      },
    })
  } catch (error) {
    next(error)
  }
}

// GET /api/works/completed/:id - Get individual completed work details
const getCompletedWorkDetails = async (req, res, next) => {
  try {
    const { id } = req.params

    // Validate ObjectId format
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid work ID format',
      })
    }

    const pipeline = [
      { $match: { _id: new ObjectId(id) } },
      {
        $lookup: {
          from: 'mps',
          localField: 'mpName', // fallback when mp_id is not present
          foreignField: 'name',
          as: 'mp_details',
        },
      },
      { $unwind: { path: '$mp_details', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          work_id: { $ifNull: ['$workId', '$work_id'] },
          work_description: { $ifNull: ['$workDescription', '$work_description'] },
          work_description_hi: { $ifNull: ['$workDescription', '$work_description'] },
          category: { $ifNull: ['$workCategory', '$category'] },
          category_hi: { $ifNull: ['$workCategory', '$category'] },
          cost: { $toDouble: { $ifNull: ['$finalAmount', '$cost'] } },
          completion_date: { $ifNull: ['$completedDate', '$completion_date'] },
          completion_year: {
            $cond: [
              { $ne: ['$completedDate', null] },
              { $year: '$completedDate' },
              {
                $cond: [
                  {
                    $and: [
                      { $ne: ['$completion_date', null] },
                      { $eq: [{ $type: '$completion_date' }, 'date'] },
                    ],
                  },
                  { $year: '$completion_date' },
                  null,
                ],
              },
            ],
          },
          location: { $ifNull: ['$ida', '$location'] },
          location_hi: { $ifNull: ['$ida', '$location'] },
          district: { $ifNull: ['$constituency', '$district'] },
          district_hi: { $ifNull: ['$constituency', '$district'] },
          state: 1,
          state_hi: '$state',
          beneficiaries: { $toInt: { $ifNull: ['$beneficiaries', 0] } },
          implementing_agency: { $ifNull: ['$implementing_agency', null] },
          implementing_agency_hi: { $ifNull: ['$implementing_agency', null] },
          photos: {
            before: { $ifNull: ['$before_photos', []] },
            after: { $ifNull: ['$after_photos', []] },
          },
          gps_coordinates: {
            latitude: '$latitude',
            longitude: '$longitude',
          },
          status_timeline: '$timeline',
          quality_rating: { $toDouble: { $ifNull: ['$quality_rating', 0] } },
          impact_metrics: {
            schools_connected: '$schools_connected',
            roads_length_km: '$roads_length_km',
            water_connections: '$water_connections',
            beneficiary_households: '$beneficiary_households',
          },
          mp_details: {
            _id: '$mp_details._id',
            name: '$mp_details.name',
            name_hi: '$mp_details.name',
            constituency: '$mp_details.constituency',
            constituency_hi: '$mp_details.constituency',
            house: '$mp_details.house',
          },
          created_at: { $ifNull: ['$created_at', '$createdAt'] },
          updated_at: { $ifNull: ['$updated_at', '$updatedAt'] },
        },
      },
    ]

    const [work] = await WorksCompleted.aggregate(pipeline)

    if (!work) {
      return res.status(404).json({
        success: false,
        message: 'Completed work not found',
      })
    }

    res.json({
      success: true,
      data: work,
      lastUpdated: new Date().toISOString(),
    })
  } catch (error) {
    next(error)
  }
}

// GET /api/works/recommended/:id - Get individual recommended work details
const getRecommendedWorkDetails = async (req, res, next) => {
  try {
    const { id } = req.params

    // Validate ObjectId format
    if (!ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid work ID format',
      })
    }

    const pipeline = [
      { $match: { _id: new ObjectId(id) } },
      {
        $lookup: {
          from: 'mps',
          localField: 'mpName',
          foreignField: 'name',
          as: 'mp_details',
        },
      },
      { $unwind: { path: '$mp_details', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          work_id: { $ifNull: ['$workId', '$work_id'] },
          work_description: { $ifNull: ['$workDescription', '$work_description'] },
          work_description_hi: { $ifNull: ['$workDescription', '$work_description'] },
          category: { $ifNull: ['$workCategory', '$category'] },
          category_hi: { $ifNull: ['$workCategory', '$category'] },
          estimated_cost: { $toDouble: { $ifNull: ['$recommendedAmount', '$estimated_cost'] } },
          recommended_date: { $ifNull: ['$recommendationDate', '$recommended_date'] },
          recommended_year: {
            $year: { $ifNull: ['$recommendationDate', { $toDate: '$recommended_date' }] },
          },
          status: { $ifNull: ['$status', 'Recommended'] },
          status_hi: { $ifNull: ['$status', 'Recommended'] },
          location: { $ifNull: ['$ida', '$location'] },
          location_hi: { $ifNull: ['$ida', '$location'] },
          district: { $ifNull: ['$constituency', '$district'] },
          district_hi: { $ifNull: ['$constituency', '$district'] },
          state: 1,
          state_hi: '$state',
          expected_beneficiaries: { $toInt: { $ifNull: ['$expected_beneficiaries', 0] } },
          priority: 1,
          priority_hi: '$priority',
          implementing_agency: { $ifNull: ['$implementing_agency', null] },
          implementing_agency_hi: { $ifNull: ['$implementing_agency', null] },
          gps_coordinates: {
            latitude: '$latitude',
            longitude: '$longitude',
          },
          status_timeline: '$timeline',
          approval_status: '$approval_details',
          expected_completion_date: { $ifNull: ['$expected_completion_date', null] },
          funding_source: { $ifNull: ['$funding_source', null] },
          environmental_clearance: { $ifNull: ['$environmental_clearance', null] },
          technical_feasibility: { $ifNull: ['$technical_feasibility', null] },
          mp_details: {
            _id: '$mp_details._id',
            name: '$mp_details.name',
            name_hi: '$mp_details.name',
            constituency: '$mp_details.constituency',
            constituency_hi: '$mp_details.constituency',
            house: '$mp_details.house',
          },
          created_at: { $ifNull: ['$created_at', '$createdAt'] },
          updated_at: { $ifNull: ['$updated_at', '$updatedAt'] },
        },
      },
    ]

    const [work] = await WorksRecommended.aggregate(pipeline)

    if (!work) {
      return res.status(404).json({
        success: false,
        message: 'Recommended work not found',
      })
    }

    res.json({
      success: true,
      data: work,
      lastUpdated: new Date().toISOString(),
    })
  } catch (error) {
    next(error)
  }
}

// GET /api/works/:workId/payments - Get payment details for a specific work
const getWorkPayments = async (req, res, next) => {
  try {
    const { workId, recommendationId } = req.params

    // Find all payments for this work ID or recommendation ID
    let query
    if (workId) {
      // Try to parse as number first, fallback to string if it fails
      const wid = parseInt(workId, 10)
      if (!Number.isNaN(wid)) {
        query = { workId: wid }
      } else {
        // If workId contains non-numeric characters, try exact string match
        query = { workId: workId }
      }
    } else if (recommendationId) {
      const rid = parseInt(recommendationId, 10)
      if (!Number.isNaN(rid)) {
        // Expenditures join on workId for recommended works as well
        query = { workId: rid }
      } else {
        // Exact string match for recommendationId
        query = { workId: recommendationId }
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Either workId or recommendationId is required',
      })
    }

    const payments = await Expenditure.find(query)
      .sort({ expenditureDate: -1 }) // Latest payments first
      .select({
        expenditureAmount: 1,
        expenditureDate: 1,
        paymentStatus: 1,
        vendor: 1,
        ida: 1,
        work: 1,
        mpName: 1,
        constituency: 1,
      })

    if (!payments || payments.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No payment records found for this work',
      })
    }

    // Calculate payment summary with proper validation
    const totalPaid = payments.reduce((sum, payment) => {
      const amount = parseFloat(payment.expenditureAmount) || 0
      return sum + (Number.isFinite(amount) ? amount : 0)
    }, 0)
    const successfulPayments = payments.filter(p => p.paymentStatus === 'Payment Success')
    const pendingPayments = payments.filter(p => p.paymentStatus !== 'Payment Success')

    // Group payments by date for better visualization
    const paymentsByDate = payments.reduce((acc, payment) => {
      const date = payment.expenditureDate
        ? payment.expenditureDate.toISOString().split('T')[0]
        : 'Unknown'
      if (!acc[date]) {
        acc[date] = {
          date,
          payments: [],
          totalAmount: 0,
          count: 0,
        }
      }
      acc[date].payments.push({
        amount: payment.expenditureAmount,
        vendor: payment.vendor,
        status: payment.paymentStatus,
        ida: payment.ida,
      })
      acc[date].totalAmount += payment.expenditureAmount || 0
      acc[date].count += 1
      return acc
    }, {})

    const paymentTimeline = Object.values(paymentsByDate).sort(
      (a, b) => new Date(b.date) - new Date(a.date)
    )

    res.json({
      success: true,
      data: {
        workId: workId ? parseInt(workId, 10) : parseInt(recommendationId, 10),
        workDetails: {
          description: payments[0]?.work,
          mpName: payments[0]?.mpName,
          constituency: payments[0]?.constituency,
          ida: payments[0]?.ida,
        },
        summary: {
          totalInstallments: payments.length,
          totalAmountPaid: totalPaid,
          successfulPayments: successfulPayments.length,
          pendingPayments: pendingPayments.length,
          firstPaymentDate: payments[payments.length - 1]?.expenditureDate,
          lastPaymentDate: payments[0]?.expenditureDate,
        },
        paymentTimeline,
        allPayments: payments.map(payment => ({
          amount: payment.expenditureAmount,
          date: payment.expenditureDate,
          status: payment.paymentStatus,
          vendor: payment.vendor,
          ida: payment.ida,
        })),
      },
      lastUpdated: new Date().toISOString(),
    })
  } catch (error) {
    next(error)
  }
}

module.exports = {
  getCompletedWorks,
  getRecommendedWorks,
  getWorkCategories,
  getConstituencies,
  getCompletedWorkDetails,
  getRecommendedWorkDetails,
  getWorkPayments,
}
