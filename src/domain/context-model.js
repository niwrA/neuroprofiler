/** Descriptive context/state metadata; never infer causes from these records. */
export const CONTEXT_MODEL_VERSION = 'context-state-v2';
export const CONTEXT_RECORD_VERSION = 1;
export const CONTEXT_FIELDS = Object.freeze(['setting', 'socialDemand', 'sensoryLoad', 'timePressure', 'autonomy', 'predictability']);
export const STATE_FIELDS = Object.freeze(['fatigue', 'stress', 'sleepQuality', 'energy']);
const LEVELS = Object.freeze(['low', 'medium', 'high', 'unknown']);
function isIsoDate(value) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) && /\d{4}-\d{2}-\d{2}T/.test(value);
}
function normalizeDimensions(source, fields) {
  if (source === undefined || source === null) return {};
  if (typeof source !== 'object' || Array.isArray(source)) throw new TypeError('Dimensions must be an object');
  const result = {};
  for (const key of Object.keys(source)) {
    if (!fields.includes(key)) throw new TypeError('Unknown dimension: ' + key);
    if (!LEVELS.includes(source[key])) throw new TypeError('Invalid level for ' + key);
    result[key] = source[key];
  }
  return result;
}
export function createContextSession({ contextId, recordedAt = new Date().toISOString(), context = {}, state = {}, instrumentVersion = '0.1.0', source = 'self_report' }) {
  if (typeof contextId !== 'string' || !contextId.trim()) throw new TypeError('contextId is required');
  if (!isIsoDate(recordedAt)) throw new TypeError('recordedAt must be an ISO timestamp');
  if (!['self_report', 'legacy_import'].includes(source)) throw new TypeError('Invalid source');
  return { schemaVersion: CONTEXT_RECORD_VERSION, modelVersion: CONTEXT_MODEL_VERSION, contextId, recordedAt, instrumentVersion, source, context: normalizeDimensions(context, CONTEXT_FIELDS), state: normalizeDimensions(state, STATE_FIELDS) };
}
export function appendContextSession(sessions, session) {
  if (!Array.isArray(sessions)) throw new TypeError('sessions must be an array');
  if (!session || session.schemaVersion !== CONTEXT_RECORD_VERSION) throw new TypeError('Invalid context session');
  return [...sessions, session];
}
export function summarizeObservations(observations, { constructId, contextId } = {}) {
  if (!Array.isArray(observations)) throw new TypeError('observations must be an array');
  const entries = observations.filter(o => o && o.origin === 'self_report' &&
    (constructId === undefined || o.constructId === constructId) &&
    (contextId === undefined || o.contextId === contextId) &&
    typeof o.value === 'number' && Number.isFinite(o.value) && o.value >= 0 && o.value <= 100 && isIsoDate(o.recordedAt)
  ).sort((a,b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));
  if (!entries.length) return { count: 0, firstAt: null, lastAt: null, min: null, max: null, range: null, mean: null, latest: null };
  const values = entries.map(o => o.value), min = Math.min(...values), max = Math.max(...values);
  return { count: values.length, firstAt: entries[0].recordedAt, lastAt: entries[entries.length-1].recordedAt, min, max, range: max-min, mean: Math.round(values.reduce((a,b) => a+b,0)/values.length*10)/10, latest: entries[entries.length-1].value };
}
export function migrateContextSessions(profile) { return Array.isArray(profile?.contextSessions) ? profile.contextSessions : []; }
