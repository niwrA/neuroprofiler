/** Measurement foundation v1: raw answers are not validated neurological measurements. */
export const INSTRUMENT_VERSION = '0.1.0';
export const MODEL_VERSION = 'measurement-v1';
export const OBSERVATION_SCHEMA_VERSION = 1;
export function scoreResponse(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) throw new RangeError('Response must be a finite value from 0 to 100');
  return Math.round(value);
}
export function createObservation({ constructId, contextId = 'self', value, recordedAt = new Date().toISOString(), instrumentVersion = INSTRUMENT_VERSION, origin = 'self_report' }) {
  if (!constructId || typeof constructId !== 'string') throw new TypeError('constructId is required');
  if (!contextId || typeof contextId !== 'string') throw new TypeError('contextId is required');
  if (!['self_report', 'legacy_self_report'].includes(origin)) throw new TypeError('Invalid observation origin');
  if (!Number.isFinite(Date.parse(recordedAt))) throw new TypeError('Invalid timestamp');
  scoreResponse(value);
  return { schemaVersion: OBSERVATION_SCHEMA_VERSION, constructId, contextId, value, recordedAt, instrumentVersion, origin, timestampMeaning: origin === 'legacy_self_report' ? 'migration_time' : 'recorded_time' };
}
export function scoreObservations(observations) {
  const scores = {};
  for (const observation of observations) {
    if (!['self_report', 'legacy_self_report'].includes(observation.origin)) continue;
    const contextId = observation.contextId || 'self';
    scores[contextId] ??= {};
    scores[contextId][observation.constructId] = scoreResponse(observation.value);
  }
  return scores;
}
/** Only explicit legacy answers are candidates; never migrate example scores or offsets. */
export function migrateLegacyObservations(profile, recordedAt = new Date().toISOString()) {
  if (Array.isArray(profile.observations)) return profile.observations;
  const result = [];
  function add(constructId, contextId, value) {
    try { result.push(createObservation({ constructId, contextId, value, recordedAt, origin: 'legacy_self_report' })); } catch { /* Invalid legacy values remain in the original profile. */ }
  }
  for (const [constructId, value] of Object.entries(profile.answers || {})) add(constructId, 'self', value);
  for (const [contextId, answers] of Object.entries(profile.contextAnswers || {})) {
    for (const [constructId, value] of Object.entries(answers || {})) add(constructId, contextId, value);
  }
  return result;
}
export function getScoreEvidence({ constructId, contextId = 'self', observations = [], defaults = {}, contextOffsets = {} }) {
  const observed = observations.filter(item => item && item.constructId === constructId && item.contextId === contextId && ['self_report', 'legacy_self_report'].includes(item.origin) && Number.isFinite(item.value) && item.value >= 0 && item.value <= 100);
  if (observed.length) {
    const last = observed[observed.length - 1];
    return { value: scoreResponse(last.value), origin: last.origin, measured: true, recordedAt: last.recordedAt };
  }
  const base = defaults[constructId];
  if (base === undefined) return { value: null, origin: 'missing', measured: false };
  const offset = contextId === 'self' ? 0 : (contextOffsets[contextId]?.[constructId] ?? 0);
  return { value: Math.max(0, Math.min(100, Math.round(base + offset))), origin: 'illustrative', measured: false };
}
