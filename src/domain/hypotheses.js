/** Candidate explanations, not inferred brain mechanisms or diagnoses. */
export const HYPOTHESIS_MODEL_VERSION = 'hypotheses-v3';
export const MECHANISM_FAMILIES = Object.freeze([
  { id: 'attention', label: 'Attention regulation', scope: 'Allocation, maintenance and shifting of attention' },
  { id: 'executive', label: 'Executive control', scope: 'Initiation, sequencing and updating plans' },
  { id: 'motivation', label: 'Motivation and learning', scope: 'Interest, reward and learning history' },
  { id: 'perception', label: 'Perceptual processing', scope: 'Selection and integration of sensory input' },
  { id: 'arousal', label: 'Arousal and stress regulation', scope: 'Responses to demands and perceived uncertainty' },
  { id: 'energy', label: 'Energetic regulation', scope: 'Fatigue, pacing and recovery' },
  { id: 'social', label: 'Social information processing', scope: 'Communication demands and interpersonal interpretation' },
  { id: 'prediction', label: 'Prediction and uncertainty', scope: 'Expectations, transitions and surprise' },
]);
const QUESTIONS = Object.freeze([
  { id: 'interruption', title: 'What changes focus after interruptions?', constructId: 'focus', contextFactor: 'timePressure', mechanismId: 'attention',
    candidates: [
      { id: 'demand', label: 'Task demands', explanation: 'Differences may reflect time pressure and interruptions in the setting.', prediction: 'Across repeated, comparable tasks, focus ratings may differ between low- and high-pressure settings.' },
      { id: 'state', label: 'Current state', explanation: 'Fatigue or stress may co-occur with changes in reported focus.', prediction: 'Within the same context, focus ratings may differ between lower- and higher-fatigue occasions.' },
      { id: 'measurement', label: 'Recall and measurement', explanation: 'Differences may reflect recall, question interpretation, or random variation.', prediction: 'Ratings may fluctuate without a reproducible relationship to recorded context or state.' },
    ] },
  { id: 'recovery', title: 'When does recovery feel easier?', constructId: 'recovery', contextFactor: 'sensoryLoad', mechanismId: 'energy',
    candidates: [
      { id: 'demand', label: 'Sensory demand', explanation: 'Reported recovery may vary with environmental sensory load.', prediction: 'Recovery ratings may differ across repeated low- and high-sensory-load occasions.' },
      { id: 'state', label: 'Current fatigue', explanation: 'Prior fatigue may co-occur with perceived recovery.', prediction: 'Recovery ratings may vary with recorded fatigue, even in the same setting.' },
      { id: 'measurement', label: 'Recall and measurement', explanation: 'Differences may be due to retrospective recall or unstable rating anchors.', prediction: 'No consistent pattern will replicate across comparable observations.' },
    ] },
  { id: 'starting', title: 'What influences getting started?', constructId: 'starting', contextFactor: 'timePressure', mechanismId: 'executive',
    candidates: [
      { id: 'demand', label: 'Task structure and pressure', explanation: 'Initiation may differ with deadlines or structure in the environment.', prediction: 'Starting ratings may vary systematically across comparable tasks with different time demands.' },
      { id: 'state', label: 'Available energy', explanation: 'Energy or fatigue may co-occur with reported initiation.', prediction: 'Starting ratings may differ between low- and high-energy occasions.' },
      { id: 'measurement', label: 'Recall and measurement', explanation: 'Retrospective reports may differ without a stable underlying change.', prediction: 'Differences will not replicate reliably when similar situations are measured again.' },
    ] },
]);
export const RESEARCH_QUESTIONS = QUESTIONS.map(({ id, title, constructId, contextFactor, mechanismId }) => ({ id, title, constructId, contextFactor, mechanismId }));
function validObservation(o, constructId) {
  return o && o.constructId === constructId && ['self_report','legacy_self_report'].includes(o.origin) &&
    typeof o.value === 'number' && Number.isFinite(o.value) && o.value >= 0 && o.value <= 100 &&
    typeof o.contextId === 'string' && Number.isFinite(Date.parse(o.recordedAt));
}
function validSession(s) { return s && typeof s.contextId === 'string' && Number.isFinite(Date.parse(s.recordedAt)); }
export function inspectQuestion(questionId, observations = [], sessions = []) {
  const question = QUESTIONS.find(q => q.id === questionId);
  if (!question) throw new RangeError('Unknown research question');
  if (!Array.isArray(observations) || !Array.isArray(sessions)) throw new TypeError('Expected arrays');
  const relevant = observations.filter(o => validObservation(o, question.constructId));
  const distinctContexts = new Set(relevant.map(o => o.contextId)).size;
  const sessionsWithFactor = sessions.filter(s => validSession(s) && ['low','medium','high'].includes(s.context?.[question.contextFactor]));
  return {
    id: question.id, title: question.title, constructId: question.constructId,
    mechanismFamily: MECHANISM_FAMILIES.find(f => f.id === question.mechanismId),
    evidence: { observationCount: relevant.length, distinctContexts, repeatedObservations: relevant.length > distinctContexts, contextSessionsWithFactor: sessionsWithFactor.length, linkage:'unlinked', assessment: relevant.length < 2 ? 'insufficient_observations' : 'descriptive_only' },
    alternatives: question.candidates.map(c => ({...c,status:'untested',supports:[],contradicts:[]})),
    limitations: ['These alternatives are conceptual examples, not individualized causal inferences.', 'Retrospective observations and context sessions are not linked by timestamps.', 'Self-report cannot establish a neural mechanism or causal effect.', 'No statistical or psychometric validation has been performed.'],
  };
}
