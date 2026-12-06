/** Voluntary within-person research check-ins; descriptive, not diagnostic. */
export const RESEARCH_SCHEMA_VERSION = 1;
export const RESEARCH_MODEL_VERSION = 'personal-research-v4';
export const RESEARCH_FACTORS = Object.freeze(['sensoryLoad','socialDemand','timePressure','fatigue','stress','energy']);
const LEVELS = ['unknown','low','medium','high'];
const QUESTIONS = Object.freeze({ interruption:'focus', recovery:'recovery', starting:'starting' });
const CONTEXT_FIELDS = ['sensoryLoad','socialDemand','timePressure'];
const STATE_FIELDS = ['fatigue','stress','energy'];
function timestamp(value) { return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)); }
function identifier() { return globalThis.crypto?.randomUUID?.() || 'research-'+Date.now()+'-'+Math.random().toString(36).slice(2); }
function levels(source, fields) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) throw new TypeError('Invalid context/state');
  for (const [key,value] of Object.entries(source)) {
    if (!fields.includes(key) || !LEVELS.includes(value)) throw new TypeError('Invalid factor '+key);
  }
  return {...source};
}
export function createResearchSession({ questionId, contextId, value, context = {}, state = {}, note = '', consent, recordedAt = new Date().toISOString(), id = identifier() }) {
  if (consent !== true) throw new Error('Explicit research logging consent is required');
  if (!Object.hasOwn(QUESTIONS,questionId)) throw new RangeError('Unknown research question');
  if (typeof contextId !== 'string' || !contextId.trim()) throw new TypeError('Context required');
  if (!Number.isInteger(value) || value < 0 || value > 100) throw new RangeError('Rating must be an integer from 0 to 100');
  if (!timestamp(recordedAt)) throw new TypeError('Invalid timestamp');
  if (typeof id !== 'string' || !id.trim()) throw new TypeError('Session ID required');
  if (typeof note !== 'string' || note.length > 1000) throw new RangeError('Note too long');
  return {
    id, schemaVersion: RESEARCH_SCHEMA_VERSION, modelVersion: RESEARCH_MODEL_VERSION, recordedAt,
    questionId, contextId, consent: { researchLog:true, at:recordedAt },
    observation: { sessionId:id, constructId:QUESTIONS[questionId], value, responseType:'current_self_report', recordedAt },
    conditions: { sessionId:id, contextId, context:levels(context,CONTEXT_FIELDS), state:levels(state,STATE_FIELDS), recordedAt },
    note:note.trim(),
  };
}
export function isValidResearchSession(s) {
  if (!s || s.schemaVersion !== RESEARCH_SCHEMA_VERSION || !Object.hasOwn(QUESTIONS,s.questionId)) return false;
  if (typeof s.id !== 'string' || !s.id || !timestamp(s.recordedAt) || s.consent?.researchLog !== true) return false;
  if (s.observation?.sessionId !== s.id || s.conditions?.sessionId !== s.id || s.observation?.constructId !== QUESTIONS[s.questionId]) return false;
  if (typeof s.contextId !== 'string' || !s.contextId || s.conditions?.contextId !== s.contextId || !Number.isInteger(s.observation?.value) || s.observation.value < 0 || s.observation.value > 100) return false;
  if (s.observation.recordedAt !== s.recordedAt || s.conditions.recordedAt !== s.recordedAt) return false;
  try { levels(s.conditions.context,CONTEXT_FIELDS); levels(s.conditions.state,STATE_FIELDS); } catch { return false; }
  return true;
}
export function migrateResearchSessions(profile) {
  if (!Array.isArray(profile?.researchSessions)) return [];
  const seen = new Set();
  return profile.researchSessions.filter(s => isValidResearchSession(s) && !seen.has(s.id) && seen.add(s.id));
}
export function addResearchSession(sessions,session) {
  if (!Array.isArray(sessions) || !isValidResearchSession(session)) throw new TypeError('Invalid sessions');
  if (sessions.some(s => s.id === session.id)) throw new Error('Duplicate session ID');
  return [...sessions,session];
}
const round = n => Math.round(n*10)/10;
export function researchSummary(sessions,{questionId,factor='timePressure'}={}) {
  if (!Array.isArray(sessions)) throw new TypeError('Expected sessions array');
  if (!Object.hasOwn(QUESTIONS,questionId)) throw new RangeError('Unknown research question');
  if (!RESEARCH_FACTORS.includes(factor)) throw new RangeError('Unknown factor');
  const entries = migrateResearchSessions({researchSessions:sessions}).filter(s => s.questionId === questionId);
  const byLevel = Object.fromEntries(LEVELS.map(level => {
    const selected = entries.filter(s => (s.conditions.context[factor] ?? s.conditions.state[factor] ?? 'unknown') === level);
    return [level,{count:selected.length,mean:selected.length?round(selected.reduce((n,s)=>n+s.observation.value,0)/selected.length):null}];
  }));
  const sufficient = byLevel.low.count>=2 && byLevel.high.count>=2;
  return {count:entries.length,distinctContexts:new Set(entries.map(s=>s.contextId)).size,byLevel,
    comparison:sufficient?{lowMean:byLevel.low.mean,highMean:byLevel.high.mean,difference:round(byLevel.high.mean-byLevel.low.mean)}:null,
    assessment:sufficient?'exploratory_descriptive_only':'insufficient_repeated_levels',
    limitations:['No causal effect is estimated.','State, context, timing and measurement error may confound comparisons.','A 0–100 report is not a validated neural measurement.']};
}
