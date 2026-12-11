const test = require('node:test')
const assert = require('node:assert/strict')
const { schemas } = require('../middleware/validation')
const { rejectNonScalarQuery } = require('../middleware/sanitization')
const { buildCacheKey } = require('../middleware/cache')
const errorHandler = require('../middleware/errorHandler')

const mockRes = () => {
  const res = { statusCode: 200, body: undefined }
  res.status = code => {
    res.statusCode = code
    return res
  }
  res.json = body => {
    res.body = body
    return res
  }
  return res
}

const validateWorks = query =>
  schemas['pagination+worksFilters'].validate(query, {
    allowUnknown: true,
    context: { currentYear: new Date().getFullYear() },
  })

test('has_payments validates to a real boolean', () => {
  assert.equal(validateWorks({ has_payments: 'true' }).value.has_payments, true)
  assert.equal(validateWorks({ has_payments: '1' }).value.has_payments, true)
  assert.equal(validateWorks({ has_payments: 'false' }).value.has_payments, false)
  assert.equal(validateWorks({ has_payments: '0' }).value.has_payments, false)
  assert.equal(validateWorks({ has_payments: '' }).value.has_payments, undefined)
  assert.ok(validateWorks({ has_payments: 'maybe' }).error)
})

test('year upper bound follows the current year from context', () => {
  const thisYear = new Date().getFullYear()
  assert.equal(validateWorks({ year: String(thisYear) }).error, undefined)
  assert.ok(validateWorks({ year: String(thisYear + 1) }).error)
  const nextYearContext = schemas['pagination+worksFilters'].validate(
    { year: String(thisYear + 1) },
    { allowUnknown: true, context: { currentYear: thisYear + 1 } }
  )
  assert.equal(nextYearContext.error, undefined)
})

test('search accepts Indian scripts and common punctuation', () => {
  for (const search of ['सड़क निर्माण', "St. John's", 'Road, Ward 5', 'A & B', 'ಶಾಲೆ']) {
    assert.equal(validateWorks({ search }).error, undefined, search)
  }
  for (const search of ['<script>', 'a+b', 'x{2}']) {
    assert.ok(validateWorks({ search }).error, search)
  }
})

test('rejects repeated or nested query parameters', () => {
  let called = false
  const res = mockRes()
  rejectNonScalarQuery({ query: { state: ['Kerala', 'Goa'] } }, res, () => {
    called = true
  })
  assert.equal(called, false)
  assert.equal(res.statusCode, 400)

  const res2 = mockRes()
  rejectNonScalarQuery({ query: { state: { ne: 'x' } } }, res2, () => {})
  assert.equal(res2.statusCode, 400)

  let passed = false
  rejectNonScalarQuery({ query: { state: 'Kerala', page: '2' } }, mockRes(), () => {
    passed = true
  })
  assert.equal(passed, true)
})

test('cache key ignores query parameter order', () => {
  const a = buildCacheKey(
    {
      method: 'GET',
      baseUrl: '/api/works',
      path: '/completed',
      query: { state: 'Kerala', page: 1 },
    },
    'v1'
  )
  const b = buildCacheKey(
    {
      method: 'GET',
      baseUrl: '/api/works',
      path: '/completed',
      query: { page: 1, state: 'Kerala' },
    },
    'v1'
  )
  const c = buildCacheKey(
    {
      method: 'GET',
      baseUrl: '/api/works',
      path: '/completed',
      query: { page: 2, state: 'Kerala' },
    },
    'v1'
  )
  assert.equal(a, b)
  assert.notEqual(a, c)
})

test('5xx errors do not leak details in production', () => {
  const previous = process.env.NODE_ENV
  const req = { correlationId: 'c1', method: 'GET', url: '/x', ip: '::1', get: () => 'test' }
  try {
    process.env.NODE_ENV = 'production'
    const res = mockRes()
    errorHandler(new Error('E11000 duplicate key in db.secret_collection'), req, res, () => {})
    assert.equal(res.statusCode, 500)
    assert.equal(res.body.error, 'Internal Server Error')

    const badRequest = Object.assign(new Error('Unexpected token in JSON'), { status: 400 })
    const res2 = mockRes()
    errorHandler(badRequest, req, res2, () => {})
    assert.equal(res2.statusCode, 400)
    assert.equal(res2.body.error, 'Unexpected token in JSON')
  } finally {
    process.env.NODE_ENV = previous
  }
})
