import test from 'node:test';
import assert from 'node:assert/strict';
import { createObservation, scoreObservations, migrateLegacyObservations, getScoreEvidence, scoreResponse } from '../src/domain/measurement.js';
import { createContextSession, appendContextSession, summarizeObservations, migrateContextSessions } from '../src/domain/context-model.js';
import { inspectQuestion, MECHANISM_FAMILIES, RESEARCH_QUESTIONS } from '../src/domain/hypotheses.js';
import { createResearchSession, isValidResearchSession, migrateResearchSessions, addResearchSession, researchSummary } from '../src/domain/personal-research.js';
import { CONSTRUCT_REGISTRY, INITIAL_EVIDENCE_REGISTER, auditPersonalData, evidenceOverview, instrumentRecord, validationReport } from '../src/domain/validation.js';
import { ITEM_DICTIONARY, STUDY_PROTOCOLS, verifyItemDictionary, protocolReadiness, createProtocolDraft } from '../src/domain/research-protocol.js';
import { stats, questions, contextQuestionStats, contextResponseOptions } from '../src/data.js';

const now = '2026-10-25T10:00:00.000Z';
const obs = (overrides = {}) => ({constructId:'focus',contextId:'work',value:50,origin:'self_report',recordedAt:now,...overrides});
const sample = (value,pressure='low',extra={}) => createResearchSession({questionId:'interruption',contextId:'work',value,context:{timePressure:pressure},state:{fatigue:'medium'},consent:true,...extra});

// V1: raw responses and provenance
test('scores preserve valid response scale and reject invalid inputs',()=>{
  assert.equal(scoreResponse(39),39);
  for(const value of [NaN,101,-1,null,'39']) assert.throws(()=>scoreResponse(value),RangeError);
});
test('observation preserves original value, source, context and version',()=>{
  const o=createObservation({constructId:'focus',contextId:'work',value:70.25,recordedAt:now});
  assert.equal(o.value,70.25);assert.equal(o.origin,'self_report');assert.equal(o.contextId,'work');
  assert.equal(o.instrumentVersion,'0.1.0');assert.equal(o.timestampMeaning,'recorded_time');
});
test('legacy migration never treats demo scores as observations',()=>{
  const p={scores:{focus:82},answers:{switching:39},contextScores:{work:{focus:90}},contextAnswers:{work:{focus:75}}};
  const items=migrateLegacyObservations(p,now);
  assert.equal(items.length,2);assert.equal(scoreObservations(items).work.focus,75);
  assert.ok(items.every(o=>o.origin==='legacy_self_report'&&o.timestampMeaning==='migration_time'));
});
test('migration is idempotent and invalid legacy values are not manufactured',()=>{
  const original={answers:{focus:80,memory:null}};
  const items=migrateLegacyObservations(original,now);
  assert.equal(items.length,1);assert.deepEqual(migrateLegacyObservations({...original,observations:items}),items);
});
test('illustrative fallback is not measured',()=>{
  const e=getScoreEvidence({constructId:'focus',contextId:'work',defaults:{focus:82},contextOffsets:{work:{focus:7}}});
  assert.deepEqual({value:e.value,origin:e.origin,measured:e.measured},{value:89,origin:'illustrative',measured:false});
});
test('real observations override illustrative values',()=>{
  const e=getScoreEvidence({constructId:'focus',contextId:'work',observations:[createObservation({constructId:'focus',contextId:'work',value:63})],defaults:{focus:82}});
  assert.equal(e.value,63);assert.equal(e.measured,true);
});
test('invalid and fabricated observation provenance is rejected',()=>{
  assert.throws(()=>createObservation({constructId:'focus',value:60,origin:'illustrative'}));
  assert.equal(getScoreEvidence({constructId:'focus',contextId:'work',observations:[obs({origin:'illustrative'})]}).measured,false);
});
// V2: separate descriptive context/state records
test('creates a versioned context record without inferring missing fields',()=>{
  const r=createContextSession({contextId:'work',recordedAt:now,context:{sensoryLoad:'high'},state:{fatigue:'low'}});
  assert.equal(r.context.sensoryLoad,'high');assert.deepEqual(r.state,{fatigue:'low'});assert.equal(r.schemaVersion,1);
});
test('rejects unknown context fields and invalid levels',()=>{
  assert.throws(()=>createContextSession({contextId:'work',state:{diagnosis:'high'}}));
  assert.throws(()=>createContextSession({contextId:'work',context:{sensoryLoad:8}}));
});
test('retains repeated context sessions',()=>{
  const a=createContextSession({contextId:'work'});assert.equal(appendContextSession([a],a).length,2);
});
test('summarizes matching current records in time order; excludes examples and migrated timestamps',()=>{
  const r=summarizeObservations([obs({value:80,recordedAt:'2026-10-25T12:00:00Z'}),obs({value:40,recordedAt:'2026-10-24T12:00:00Z'}),obs({value:99,origin:'illustrative'}),obs({contextId:'home'}),obs({origin:'legacy_self_report'})],{constructId:'focus',contextId:'work'});
  assert.equal(r.count,2);assert.equal(r.mean,60);assert.equal(r.latest,80);assert.equal(r.range,40);
});
test('unknown historical context is never reconstructed',()=>assert.deepEqual(migrateContextSessions({contextScores:{work:{focus:90}}}),[]));
// V3: competing hypotheses
test('eight unique conceptual mechanism families',()=>{
  assert.equal(MECHANISM_FAMILIES.length,8);assert.equal(new Set(MECHANISM_FAMILIES.map(f=>f.id)).size,8);
});
test('every question has competing untested alternatives',()=>{
  for(const q of RESEARCH_QUESTIONS) {const r=inspectQuestion(q.id);assert.ok(r.alternatives.length>=3);assert.ok(r.alternatives.every(a=>a.status==='untested'&&a.prediction));}
});
test('illustrative scores cannot become evidence',()=>assert.equal(inspectQuestion('interruption',[obs({origin:'illustrative'})]).evidence.observationCount,0));
test('coincident timestamps do not create a research linkage',()=>{
  const r=inspectQuestion('interruption',[obs(),obs({value:60})],[createContextSession({contextId:'work',recordedAt:now,context:{timePressure:'high'}})]);
  assert.equal(r.evidence.repeatedObservations,true);assert.equal(r.evidence.linkage,'unlinked');assert.ok(r.alternatives.every(a=>a.status==='untested'));
});
test('invalid questions and input arrays rejected',()=>{
  assert.throws(()=>inspectQuestion('not-a-question'),RangeError);assert.throws(()=>inspectQuestion('recovery',{}),TypeError);
});
// V4: consent and explicit linkage
test('explicit consent and valid integer rating required',()=>{
  assert.throws(()=>createResearchSession({questionId:'interruption',contextId:'work',value:40}),/consent/);
  assert.throws(()=>sample(101),/Rating/);assert.throws(()=>sample(20,'extreme'),/Invalid factor/);assert.throws(()=>sample(20,'low',{note:'x'.repeat(1001)}),/Note too long/);
});
test('observation and conditions explicitly share session identity',()=>{
  const s=sample(35);assert.equal(s.observation.sessionId,s.id);assert.equal(s.conditions.sessionId,s.id);assert.equal(s.observation.constructId,'focus');assert.equal(s.observation.responseType,'current_self_report');assert.equal(isValidResearchSession(s),true);
});
test('mismatched IDs and timestamps cannot be linked',()=>{
  const s=sample(35),bad=structuredClone(s),wrongTime=structuredClone(s);
  bad.conditions.sessionId='other';wrongTime.conditions.recordedAt='2020-01-01T10:00:00Z';
  assert.equal(isValidResearchSession(bad),false);assert.equal(isValidResearchSession(wrongTime),false);assert.deepEqual(migrateResearchSessions({contextSessions:[s],observations:[s]}),[]);assert.deepEqual(migrateResearchSessions({researchSessions:[s,bad]}),[s]);
});
test('repeated sessions retained and duplicate IDs rejected',()=>{
  const a=sample(35),b=sample(51),stored=addResearchSession(addResearchSession([],a),b);
  assert.equal(stored.length,2);assert.throws(()=>addResearchSession(stored,a),/Duplicate/);assert.equal(migrateResearchSessions({researchSessions:[a,a]}).length,1);
});
test('wrong context/state field classification rejected',()=>assert.throws(()=>sample(40,'low',{context:{fatigue:'high'}}),/Invalid factor/));
test('insufficient sample prevents comparison',()=>{
  const r=researchSummary([sample(40),sample(70,'high')],{questionId:'interruption',factor:'timePressure'});
  assert.equal(r.comparison,null);assert.equal(r.count,2);assert.equal(r.assessment,'insufficient_repeated_levels');
});
test('comparison descriptive only, deduplicated and invalid records excluded',()=>{
  const a=sample(30),bad=structuredClone(sample(99));bad.observation.sessionId='bad';
  const r=researchSummary([a,a,sample(40),sample(60,'high'),sample(80,'high'),bad],{questionId:'interruption',factor:'timePressure'});
  assert.deepEqual(r.comparison,{lowMean:35,highMean:70,difference:35});assert.equal(r.assessment,'exploratory_descriptive_only');assert.equal(r.count,4);
});
// V5: instrument status independent of user data
test('22 unique exploratory constructs match live registry',()=>{
  assert.equal(CONSTRUCT_REGISTRY.length,22);assert.deepEqual(new Set(CONSTRUCT_REGISTRY.map(x=>x.id)),new Set(stats.map(x=>x.id)));assert.ok(CONSTRUCT_REGISTRY.every(x=>x.validation==='not_evaluated'));
});
test('more reports never validate an instrument',()=>{
  const r=validationReport({observations:Array.from({length:100},()=>obs()),generatedAt:now});
  assert.equal(r.evidence.counts.not_evaluated,7);assert.equal(r.evidence.allSupported,false);assert.equal(r.quality.observations.usable,100);
});
test('incomplete and invalid evidence registers rejected',()=>{
  assert.throws(()=>evidenceOverview([]),/Incomplete/);assert.throws(()=>evidenceOverview(INITIAL_EVIDENCE_REGISTER.map((x,i)=>i===0?{...x,status:'validated'}:x)),/Invalid/);
});
test('illustrative data excluded from quality counts',()=>{
  const r=auditPersonalData({observations:[obs({origin:'illustrative'}),obs()]});assert.equal(r.observations.usable,1);assert.equal(r.observations.excluded,1);
});
test('unknown constructs, invalid scores and timestamps excluded',()=>{
  const r=auditPersonalData({observations:[obs({constructId:'IQ'}),obs({value:200}),obs({recordedAt:'yesterday'})]});assert.equal(r.observations.excluded,3);assert.equal(r.observations.unknownConstruct,1);assert.equal(r.observations.invalidValue,1);assert.equal(r.observations.invalidTimestamp,1);
});
test('legacy reports are identified separately',()=>{
  const r=auditPersonalData({observations:[obs({origin:'legacy_self_report'})]});assert.equal(r.observations.legacy,1);assert.equal(r.observations.usable,1);
});
test('quality counts only valid unique explicitly linked sessions',()=>{
  const s=sample(40),bad=structuredClone(s);bad.conditions.sessionId='other';
  const r=auditPersonalData({researchSessions:[s,s,bad,{...s,consent:null}]});assert.equal(r.linkedResearch.structurallyLinked,1);assert.equal(r.linkedResearch.excluded,3);
});
test('methodology export never contains raw answer or note contents',()=>{
  const r=validationReport({observations:[obs({note:'PERSONAL SECRET'})],researchSessions:[sample(40,'low',{note:'PERSONAL SECRET'})],generatedAt:now});assert.ok(!JSON.stringify(r).includes('PERSONAL SECRET'));assert.ok(instrumentRecord().prohibitedClaims.includes('diagnosis'));assert.equal(r.reportType,'local_methodology_and_data_quality');
});
test('invalid quality input and report timestamps rejected',()=>{
  assert.throws(()=>auditPersonalData({observations:{}}),/Expected arrays/);assert.throws(()=>validationReport({generatedAt:'invalid'}),/timestamp/);
});
// V6: instrument definitions and research plans
test('all 22 live general item wordings and response options are represented',()=>{
  assert.equal(ITEM_DICTIONARY.length,22);assert.equal(new Set(ITEM_DICTIONARY.map(i=>i.constructId)).size,22);
  for(const item of ITEM_DICTIONARY){const q=questions.find(q=>q.stat===item.constructId);assert.ok(q);assert.equal(item.questionText,q.text);assert.deepEqual(item.responseOptions,q.options);}
  assert.equal(verifyItemDictionary().incompleteWording.length,0);
});
test('live item wording is not automatically a reviewed archive',()=>assert.equal(verifyItemDictionary().readyForContentStudy,false));
test('unknown and duplicate constructs reported',()=>{
  const r=verifyItemDictionary([...ITEM_DICTIONARY,ITEM_DICTIONARY[0],{constructId:'not-real',questionText:'x'}]);assert.deepEqual(r.duplicates,['focus']);assert.deepEqual(r.unknown,['not-real']);
});
test('five distinct draft studies with no registered validation',()=>{
  assert.equal(STUDY_PROTOCOLS.length,5);assert.equal(new Set(STUDY_PROTOCOLS.map(s=>s.id)).size,5);assert.ok(STUDY_PROTOCOLS.every(s=>s.status==='draft_not_preregistered'));
});
test('protocol readiness without reviewed evidence remains incomplete',()=>{
  const r=protocolReadiness({studyId:'S1'});assert.equal(r.readyToSeekReview,false);assert.equal(r.validationStatus,'not_evaluated');
});
test('invalid study and export timestamp rejected',()=>{
  assert.throws(()=>protocolReadiness({studyId:'S0'}),RangeError);assert.throws(()=>createProtocolDraft({generatedAt:'bad-time'}),TypeError);
});
test('draft export contains context templates and no personal records',()=>{
  const draft=createProtocolDraft({generatedAt:now});assert.equal(draft.status,'draft_not_preregistered');assert.equal(draft.registration.registrationId,null);assert.equal(draft.items.length,22);assert.equal(draft.studies.length,5);
  assert.deepEqual(draft.contextItems.statIds,contextQuestionStats);assert.deepEqual(draft.contextItems.responseOptions,contextResponseOptions);
  assert.doesNotMatch(JSON.stringify(draft),/researchSessions|profileName|assessmentAnswers|localStorage/);
});
