const { Expenditure } = require('../models')
const { escapeRegex } = require('./validators')

const PAYMENT_SUCCESS = 'Payment Success'

/**
 * Read a boolean query flag. Validation middleware already turns it into a
 * real boolean on routes that use it; routes without validation still get raw
 * strings. Returns undefined when the flag is absent or blank, and null when
 * it is present but not a recognised boolean.
 */
const parseBooleanParam = value => {
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value === 'boolean') return value
  const normalized = String(value).trim().toLowerCase()
  if (normalized === 'true' || normalized === '1') return true
  if (normalized === 'false' || normalized === '0') return false
  return null
}

const isBlank = value => value === undefined || value === null || value === ''

/**
 * Calendar-year range on a stored date field (UTC, same as $year).
 * Returns undefined when no year is requested and null when it is invalid.
 */
const buildYearRange = year => {
  if (isBlank(year)) return undefined
  const y = Number(year)
  if (!Number.isInteger(y) || y < 1900 || y > 9999) return null
  return { $gte: new Date(Date.UTC(y, 0, 1)), $lt: new Date(Date.UTC(y + 1, 0, 1)) }
}

/**
 * Inclusive amount range. Returns undefined when neither bound is given and
 * null when a bound is not a non-negative number.
 */
const buildCostRange = (minCost, maxCost) => {
  const range = {}
  if (!isBlank(minCost)) {
    const min = Number(minCost)
    if (!Number.isFinite(min) || min < 0) return null
    range.$gte = min
  }
  if (!isBlank(maxCost)) {
    const max = Number(maxCost)
    if (!Number.isFinite(max) || max < 0) return null
    range.$lte = max
  }
  return Object.keys(range).length > 0 ? range : undefined
}

/** Case-insensitive substring search on description and implementing agency. */
const buildSearchFilter = search => {
  const term = typeof search === 'string' ? search.trim() : ''
  if (!term) return undefined
  const pattern = new RegExp(escapeRegex(term), 'i')
  return { $or: [{ workDescription: pattern }, { ida: pattern }] }
}

/**
 * Map a client sort key (API name or stored name, optional leading '-') to a
 * stored field. Unknown keys return null so callers can answer 400 instead of
 * passing arbitrary field paths to MongoDB. _id is added as a tie-breaker so
 * paging is stable when many works share a date.
 */
const resolveSort = (sort, allowedFields, defaultSort) => {
  const raw = isBlank(sort) ? defaultSort : String(sort).trim()
  const descending = raw.startsWith('-')
  const key = descending ? raw.slice(1) : raw
  if (!Object.prototype.hasOwnProperty.call(allowedFields, key)) return null
  const direction = descending ? -1 : 1
  return { [allowedFields[key]]: direction, _id: direction }
}

const COMPLETED_SORT_FIELDS = {
  completedDate: 'completedDate',
  completion_date: 'completedDate',
  date: 'completedDate',
  finalAmount: 'finalAmount',
  cost: 'finalAmount',
  workCategory: 'workCategory',
  category: 'workCategory',
  constituency: 'constituency',
  district: 'constituency',
  state: 'state',
  mpName: 'mpName',
}

const RECOMMENDED_SORT_FIELDS = {
  recommendationDate: 'recommendationDate',
  recommended_date: 'recommendationDate',
  date: 'recommendationDate',
  recommendedAmount: 'recommendedAmount',
  estimated_cost: 'recommendedAmount',
  cost: 'recommendedAmount',
  workCategory: 'workCategory',
  category: 'workCategory',
  constituency: 'constituency',
  district: 'constituency',
  state: 'state',
  mpName: 'mpName',
}

const allowedSortList = fields => Object.keys(fields).join(', ')

/**
 * Stages that attach hasPayments / totalPaid / paymentCount to each work from
 * successful expenditures. A payment belongs to a work when workId, house,
 * Lok Sabha term and state all match (Rajya Sabha work IDs repeat across
 * states). The workId equality uses the expenditures workId index.
 */
const paymentLookupStages = () => [
  {
    $lookup: {
      from: 'expenditures',
      localField: 'workId',
      foreignField: 'workId',
      let: { house: '$house', lsTerm: '$lsTerm', state: '$state' },
      pipeline: [
        {
          $match: {
            paymentStatus: PAYMENT_SUCCESS,
            $expr: {
              $and: [
                { $eq: ['$house', '$$house'] },
                { $eq: [{ $ifNull: ['$lsTerm', null] }, { $ifNull: ['$$lsTerm', null] }] },
                { $eq: ['$state', '$$state'] },
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            totalPaid: { $sum: { $toDouble: { $ifNull: ['$expenditureAmount', 0] } } },
            paymentCount: { $sum: 1 },
          },
        },
      ],
      as: 'payment_data',
    },
  },
  {
    $addFields: {
      hasPayments: { $gt: [{ $size: '$payment_data' }, 0] },
      totalPaid: { $ifNull: [{ $arrayElemAt: ['$payment_data.totalPaid', 0] }, 0] },
      paymentCount: { $ifNull: [{ $arrayElemAt: ['$payment_data.paymentCount', 0] }, 0] },
    },
  },
  { $project: { payment_data: 0 } },
]

const paymentKey = ({ workId, house, lsTerm, state }) =>
  `${workId}|${house}|${lsTerm ?? ''}|${state}`

/**
 * Attach payment totals to an already-paged list of works with one query
 * (instead of one query per work). Rows must carry workId, house, lsTerm and
 * state.
 */
const attachPayments = async rows => {
  const workIds = [...new Set(rows.map(row => row.workId).filter(id => !isBlank(id)))]
  const totals = new Map()
  if (workIds.length > 0) {
    const payments = await Expenditure.find(
      { workId: { $in: workIds }, paymentStatus: PAYMENT_SUCCESS },
      { workId: 1, house: 1, lsTerm: 1, state: 1, expenditureAmount: 1 }
    ).lean()
    for (const payment of payments) {
      const key = paymentKey(payment)
      const entry = totals.get(key) || { totalPaid: 0, paymentCount: 0 }
      entry.totalPaid += Number(payment.expenditureAmount) || 0
      entry.paymentCount += 1
      totals.set(key, entry)
    }
  }
  return rows.map(row => {
    const entry = totals.get(paymentKey(row)) || { totalPaid: 0, paymentCount: 0 }
    return {
      ...row,
      hasPayments: entry.paymentCount > 0,
      totalPaid: entry.totalPaid,
      paymentCount: entry.paymentCount,
    }
  })
}

module.exports = {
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
}
