const { Summary } = require('../models')
const { escapeRegex } = require('./validators')

// The list of states changes only when a sync adds a new one, so a short-lived
// in-process copy is plenty. Summaries are tiny compared with the works
// collections, which is why they are the source here.
const STATES_TTL_MS = 10 * 60 * 1000
let statesCache = { at: 0, states: null }
let statesPromise = null

const getKnownStates = async () => {
  if (statesCache.states && Date.now() - statesCache.at < STATES_TTL_MS) {
    return statesCache.states
  }
  if (!statesPromise) {
    statesPromise = Summary.distinct('state', { type: 'mp_summary' })
      .then(values => {
        const states = values.filter(value => typeof value === 'string' && value.trim()).sort()
        statesCache = { at: Date.now(), states }
        return states
      })
      .finally(() => {
        statesPromise = null
      })
  }
  return statesPromise
}

/**
 * Build the value for a `state` match condition.
 *
 * State filters must match one whole state name ("Pradesh" must not match five
 * states). When the input is a known state name in any letter case, the stored
 * spelling is returned so the query can use the state indexes directly; anything
 * else falls back to an anchored, case-insensitive regex.
 */
const buildStateMatch = async state => {
  const trimmed = typeof state === 'string' ? state.trim() : ''
  if (!trimmed) return undefined

  try {
    const states = await getKnownStates()
    const lower = trimmed.toLowerCase()
    const known = states.find(name => name.toLowerCase() === lower)
    if (known) return known
  } catch {
    // Fall back to the regex below if summaries are unavailable.
  }

  return new RegExp(`^${escapeRegex(trimmed)}$`, 'i')
}

module.exports = {
  getKnownStates,
  buildStateMatch,
}
