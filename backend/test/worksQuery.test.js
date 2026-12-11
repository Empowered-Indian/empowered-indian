const test = require('node:test')
const assert = require('node:assert/strict')
const {
  parseBooleanParam,
  buildYearRange,
  buildCostRange,
  buildSearchFilter,
  resolveSort,
  COMPLETED_SORT_FIELDS,
  RECOMMENDED_SORT_FIELDS,
} = require('../utils/worksQuery')

test('parses boolean flags from validated and raw query values', () => {
  assert.equal(parseBooleanParam(true), true)
  assert.equal(parseBooleanParam(false), false)
  assert.equal(parseBooleanParam('true'), true)
  assert.equal(parseBooleanParam('1'), true)
  assert.equal(parseBooleanParam('false'), false)
  assert.equal(parseBooleanParam('0'), false)
  assert.equal(parseBooleanParam(undefined), undefined)
  assert.equal(parseBooleanParam(''), undefined)
  assert.equal(parseBooleanParam('yes'), null)
})

test('builds a UTC calendar-year range', () => {
  assert.deepEqual(buildYearRange('2025'), {
    $gte: new Date('2025-01-01T00:00:00.000Z'),
    $lt: new Date('2026-01-01T00:00:00.000Z'),
  })
  assert.equal(buildYearRange(''), undefined)
  assert.equal(buildYearRange('abc'), null)
})

test('builds inclusive cost ranges and rejects bad bounds', () => {
  assert.deepEqual(buildCostRange('100', 500), { $gte: 100, $lte: 500 })
  assert.deepEqual(buildCostRange(undefined, '0'), { $lte: 0 })
  assert.equal(buildCostRange('', undefined), undefined)
  assert.equal(buildCostRange('-1', undefined), null)
  assert.equal(buildCostRange('abc', undefined), null)
})

test('escapes search text before building the regex', () => {
  const filter = buildSearchFilter("St. John's (Road)")
  assert.equal(filter.$or[0].workDescription.source, "St\\. John's \\(Road\\)")
  assert.equal(filter.$or[0].workDescription.flags, 'i')
  assert.equal(buildSearchFilter('   '), undefined)
})

test('maps sort keys to stored fields with a stable _id tie-breaker', () => {
  assert.deepEqual(resolveSort(undefined, COMPLETED_SORT_FIELDS, '-completedDate'), {
    completedDate: -1,
    _id: -1,
  })
  assert.deepEqual(resolveSort('cost', COMPLETED_SORT_FIELDS, '-completedDate'), {
    finalAmount: 1,
    _id: 1,
  })
  assert.deepEqual(resolveSort('-recommended_date', RECOMMENDED_SORT_FIELDS, '-x'), {
    recommendationDate: -1,
    _id: -1,
  })
  assert.equal(resolveSort('a..b', COMPLETED_SORT_FIELDS, '-completedDate'), null)
  assert.equal(resolveSort('-constructor', COMPLETED_SORT_FIELDS, '-completedDate'), null)
})
