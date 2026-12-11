const v8 = require('v8')
const NodeCache = require('node-cache')
const { secureLogger } = require('../utils/logger')
const { Metadata } = require('../models')

// Create cache instance with optimized settings for low memory
const cache = new NodeCache({
  stdTTL: 6 * 60 * 60, // Reduced to 6 hours
  checkperiod: 30 * 60, // Check every 30 minutes
  useClones: false,
  maxKeys: 1000, // Increased from 100 to handle search queries
  deleteOnExpire: true, // Automatically delete expired keys
  errorOnMissing: false, // Don't throw errors on cache misses
})

// Memory monitoring and cleanup: start evicting when the V8 heap is 80% of its
// limit (set by --max-old-space-size), not at a fixed size.
const HEAP_LIMIT_MB = v8.getHeapStatistics().heap_size_limit / 1024 / 1024
const CLEANUP_THRESHOLD = 0.8
const DATA_VERSION_REFRESH_MS = 30 * 1000
const DATA_VERSION_TIMEOUT_MS = 500
let dataVersion = 'no-sync-metadata'
let dataVersionCheckedAt = 0
let dataVersionPromise = null

const getDataVersion = async () => {
  const now = Date.now()
  if (now - dataVersionCheckedAt < DATA_VERSION_REFRESH_MS) return dataVersion

  if (!dataVersionPromise) {
    dataVersionPromise = Metadata.findOne({ source: 'Official MPLADS Portal API' })
      .select('lastUpdated updatedAt')
      .lean()
      .then(metadata => {
        const timestamp = metadata?.lastUpdated || metadata?.updatedAt
        const nextDataVersion = timestamp ? new Date(timestamp).toISOString() : 'no-sync-metadata'
        if (nextDataVersion !== dataVersion) {
          cache.flushAll()
          dataVersion = nextDataVersion
        }
        dataVersionCheckedAt = Date.now()
        return dataVersion
      })
      .catch(error => {
        dataVersionCheckedAt = Date.now()
        secureLogger.warn('Could not refresh cache data version', {
          category: 'cache',
          type: 'data_version_refresh_failed',
          error: error.message,
        })
        return dataVersion
      })
      .finally(() => {
        dataVersionPromise = null
      })
  }

  // Bound the metadata lookup so a database outage cannot block otherwise
  // valid in-memory cache hits for the driver's full selection timeout.
  return Promise.race([
    dataVersionPromise,
    new Promise(resolve => setTimeout(() => resolve(dataVersion), DATA_VERSION_TIMEOUT_MS)),
  ])
}

const getMemoryUsage = () => {
  const stats = cache.getStats()
  return {
    keys: stats.keys,
    hits: stats.hits,
    misses: stats.misses,
    memoryUsageMB: process.memoryUsage().heapUsed / 1024 / 1024,
  }
}

const performMemoryCleanup = req => {
  const stats = getMemoryUsage()

  if (stats.memoryUsageMB > HEAP_LIMIT_MB * CLEANUP_THRESHOLD) {
    const keys = cache.keys()
    const keysToDelete = Math.floor(keys.length * 0.3) // Clear 30% when memory is high

    secureLogger.warn(
      'Memory-based cache cleanup triggered',
      {
        category: 'cache',
        type: 'memory_cleanup',
        memoryUsageMB: stats.memoryUsageMB,
        heapLimitMB: Math.round(HEAP_LIMIT_MB),
        totalKeys: keys.length,
        keysToDelete,
      },
      req?.correlationId
    )

    // Delete oldest entries (assuming keys are roughly chronological)
    keys.slice(0, keysToDelete).forEach(key => cache.del(key))

    // Force garbage collection if available
    if (global.gc) {
      global.gc()
    }

    return true
  }
  return false
}

/**
 * Cache key from the route path plus the query parameters in sorted order,
 * read from req.query after validation, so `?a=1&b=2` and `?b=2&a=1` (or a
 * value spelled differently but validated to the same thing) share one entry.
 */
const buildCacheKey = (req, dataVersion) => {
  const path = `${req.baseUrl || ''}${req.path || ''}`
  const query = req.query && typeof req.query === 'object' ? req.query : {}
  const normalizedQuery = Object.keys(query)
    .filter(name => query[name] !== undefined)
    .sort()
    .map(name => `${encodeURIComponent(name)}=${encodeURIComponent(JSON.stringify(query[name]))}`)
    .join('&')
  const baseKey = `${dataVersion}:${req.method}:${path}?${normalizedQuery}`
  return req.user?.id ? `user:${req.user.id}:${baseKey}` : baseKey
}

// Identical requests that miss the cache at the same time share one
// computation: the first one runs the handler, the rest wait for its result.
const inFlight = new Map()

const sendCached = (res, data) =>
  res.json({
    ...data,
    cached: true,
    cache_timestamp: new Date().toISOString(),
  })

// Cache middleware factory
const cacheMiddleware = (duration = 24 * 60 * 60) => {
  return async (req, res, next) => {
    // Only cache safe idempotent GETs
    if (req.method !== 'GET') {
      return next()
    }

    const currentDataVersion = await getDataVersion()
    const key = buildCacheKey(req, currentDataVersion)

    try {
      const cachedResponse = cache.get(key)

      if (cachedResponse) {
        secureLogger.debug(
          'Cache hit',
          {
            category: 'performance',
            type: 'cache_hit',
            key,
            timestamp: new Date().toISOString(),
          },
          req.correlationId
        )
        return sendCached(res, cachedResponse)
      }

      const pending = inFlight.get(key)
      if (pending) {
        const sharedData = await pending
        if (sharedData) return sendCached(res, sharedData)
        // The first request did not produce a cacheable response; run our own.
        return next()
      }

      // This request computes the response; others with the same key wait.
      let resolveShared
      const shared = new Promise(resolve => {
        resolveShared = resolve
      })
      inFlight.set(key, shared)
      const settle = data => {
        if (inFlight.get(key) === shared) inFlight.delete(key)
        resolveShared(data)
      }
      // Release waiters even if the handler never calls res.json (stream, error
      // page, client abort).
      res.once('close', () => settle(null))
      res.once('finish', () => settle(null))

      // Store original res.json
      const originalJson = res.json

      // Prevent multiple overrides for same response object
      if (!res._cacheHandlerSet) {
        res._cacheHandlerSet = true

        // Override res.json to cache the response
        res.json = function (data) {
          const cacheable = res.statusCode === 200 && data?.success !== false
          settle(cacheable ? data : null)

          // Only cache successful responses once
          if (cacheable && !res._responseCached) {
            res._responseCached = true

            // Check memory usage before caching
            performMemoryCleanup(req)

            try {
              cache.set(key, data, duration)
            } catch (cacheError) {
              // Handle cache full errors gracefully
              if (cacheError.code === 'ECACHEFULL' || cacheError.errorcode === 'ECACHEFULL') {
                secureLogger.warn(
                  'Cache full, clearing oldest entries',
                  {
                    category: 'cache',
                    type: 'cache_full_cleanup',
                    totalKeys: cache.keys().length,
                  },
                  req.correlationId
                )

                // Clear 10% of cache entries to make room
                const keys = cache.keys()
                const keysToDelete = Math.floor(keys.length * 0.1)
                keys.slice(0, keysToDelete).forEach(k => cache.del(k))

                // Retry cache set
                try {
                  cache.set(key, data, duration)
                } catch (retryError) {
                  secureLogger.error(
                    'Cache retry failed',
                    {
                      category: 'cache',
                      error: retryError.message,
                    },
                    req.correlationId
                  )
                }
              } else {
                secureLogger.error(
                  'Cache set error',
                  {
                    category: 'cache',
                    error: cacheError.message,
                  },
                  req.correlationId
                )
              }
            }

            secureLogger.debug(
              'Response cached',
              {
                category: 'performance',
                type: 'cache_set',
                key: '[REDACTED]', // Don't log full key for security
                duration: `${duration}s`,
              },
              req.correlationId
            )
          }

          // Call original json method
          originalJson.call(this, data)

          // Clean up override after response to prevent memory leaks
          res.json = originalJson
          res._cacheHandlerSet = false
          res._responseCached = false
        }
      }

      next()
    } catch (error) {
      secureLogger.error(
        'Cache middleware error',
        {
          category: 'cache',
          type: 'cache_middleware_error',
          error: error.message,
          key,
          timestamp: new Date().toISOString(),
        },
        req.correlationId
      )
      next()
    }
  }
}

// Cache invalidation utility
const invalidateCache = pattern => {
  const keys = cache.keys()
  const keysToDelete = keys.filter(key => key.includes(pattern))

  keysToDelete.forEach(key => {
    cache.del(key)
  })

  secureLogger.info('Cache invalidation completed', {
    category: 'cache',
    type: 'cache_invalidation',
    pattern,
    entriesInvalidated: keysToDelete.length,
    timestamp: new Date().toISOString(),
  })
}

module.exports = {
  cache,
  buildCacheKey,
  cacheMiddleware,
  invalidateCache,
  getMemoryUsage,
  performMemoryCleanup,
  getDataVersion,
}
