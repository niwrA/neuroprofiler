/** Evidence status belongs to an instrument/claim, not to the person. */
import { isValidResearchSession } from './personal-research.js';
export const VALIDATION_SCHEMA_VERSION = 1;
export const VALIDATION_MODEL_VERSION = 'scientific-validation-v5';
export const INSTRUMENT_ID = 'neuroprofiler-exploratory-self-report';
export const INSTRUMENT_VERSION = '0.1.0';
export const EVIDENCE_STATES = Object.freeze(['not_evaluated','study_planned','under_study','supported','not_supported','mixed']);
export const EVIDENCE_DOMAINS = Object.freeze(['content_validity','response_process','internal_structure','reliability','measurement_invariance','external_relations','consequences']);
const GROUPS = Object.freeze({
  thinking:['focus','switching','memory','detail','bigPicture','curiosity'],
  doing:['starting','planning','persistence','finishing'],
  connecting:['sociability','expressing','perspective','directness'],
  sensing_energy:['sensitivity','filtering','change','recovery'],
  fit:['independence','structure','variety','purpose'],
});
export const CONSTRUCT_REGISTRY = Object.freeze(Object.entries(GROUPS).flatMap(([group,ids])=>ids.map(id=>Object.freeze({id,group,status:'exploratory_construct',scoreType:'ordinal_self_report',validation:'not_evaluated'}))));
const KNOWN_IDS = new Set(CONSTRUCT_REGISTRY.map(c=>c.id));
const validDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(d) && Number.isFinite(Date.parse(d));
export const INITIAL_EVIDENCE_REGISTER = Object.freeze(EVIDENCE_DOMAINS.map(domain=>Object.freeze({domain,status:'not_evaluated',evidenceIds:Object.freeze([]),note:'No registered validation study evidence in this prototype.'})));
export function instrumentRecord() {
  return {schemaVersion:VALIDATION_SCHEMA_VERSION,id:INSTRUMENT_ID,version:INSTRUMENT_VERSION,scope:'exploratory_self_report',scales:'0–100 ordinal response options',intendedUse:'self-reflection and exploratory within-person research',
    prohibitedClaims:['diagnosis','neurological_measurement','normative_percentile','causal_explanation','clinical_decision'],
    validationRegister:INITIAL_EVIDENCE_REGISTER.map(x=>({...x,evidenceIds:[]})),disclaimer:'No psychometric validation or representative norms are established by this application.'};
}
export function evidenceOverview(register=INITIAL_EVIDENCE_REGISTER) {
  if (!Array.isArray(register)||register.length!==EVIDENCE_DOMAINS.length) throw new TypeError('Incomplete evidence register');
  if (new Set(register.map(item=>item.domain)).size!==EVIDENCE_DOMAINS.length || register.some(item=>!EVIDENCE_DOMAINS.includes(item.domain)||!EVIDENCE_STATES.includes(item.status))) throw new TypeError('Invalid evidence register');
  const counts=Object.fromEntries(EVIDENCE_STATES.map(status=>[status,register.filter(r=>r.status===status).length]));
  return {counts,totalDomains:EVIDENCE_DOMAINS.length,allSupported:counts.supported===EVIDENCE_DOMAINS.length,userDataCanEstablishValidity:false};
}
export function auditPersonalData({observations=[],researchSessions=[]}={}) {
  if (!Array.isArray(observations)||!Array.isArray(researchSessions)) throw new TypeError('Expected arrays');
  const counts={recorded:observations.length,usable:0,legacy:0,unknownConstruct:0,invalidValue:0,invalidTimestamp:0,excluded:0};
  const contexts=new Set();
  for (const record of observations) {
    if (!record||typeof record!=='object') {counts.excluded++;continue;}
    if (!KNOWN_IDS.has(record.constructId)) {counts.unknownConstruct++;counts.excluded++;continue;}
    if (!Number.isFinite(record.value)||record.value<0||record.value>100) {counts.invalidValue++;counts.excluded++;continue;}
    if (!validDate(record.recordedAt)) {counts.invalidTimestamp++;counts.excluded++;continue;}
    if (!['self_report','legacy_self_report'].includes(record.origin)) {counts.excluded++;continue;}
    counts.usable++;if(record.origin==='legacy_self_report')counts.legacy++;
    contexts.add(record.contextId||'self');
  }
  const linked=new Map();
  for (const s of researchSessions) if (isValidResearchSession(s)&&!linked.has(s.id)) linked.set(s.id,s);
  return {observations:counts,distinctObservedContexts:contexts.size,linkedResearch:{recorded:researchSessions.length,structurallyLinked:linked.size,excluded:researchSessions.length-linked.size,uniqueSessionIds:linked.size},interpretation:'Data completeness and structural linkage only; not psychometric validity, repeatability, or clinical accuracy.'};
}
export function validationReport({observations=[],researchSessions=[],generatedAt=new Date().toISOString()}={}) {
  if (!validDate(generatedAt)) throw new TypeError('Invalid report timestamp');
  return {schemaVersion:VALIDATION_SCHEMA_VERSION,reportType:'local_methodology_and_data_quality',generatedAt,instrument:instrumentRecord(),constructs:CONSTRUCT_REGISTRY.map(c=>({...c})),evidence:evidenceOverview(),quality:auditPersonalData({observations,researchSessions}),
    restrictions:['Only aggregated quality counts are exported.','No inference of brain mechanisms from self-report.','No normative interpretation, diagnosis, treatment advice or validated precision claim.','Comparisons require prospective evaluation of measurement error and context effects.']};
}
