/** Portable, data-minimized person-model projection. NOT anonymous or validated.
 * Only explicit allowlisted semantic values leave the local workspace. */
import {cognitiveDefinition,cognitivePerformance,LEARNING_PROCESSES} from './cognitive-processes.js';
import {INQUIRY_VERSION,TOPICS,isInquiryRecord,responseFor} from './functional-inquiry.js';
import {EXPLORATION_VERSION,APPRAISALS,GOALS,isExplorationRecord} from './personal-context-exploration.js';
export const PORTABLE_VERSION='1.0.0';
export const PORTABLE_MODES=['cognitive','contextual','combined'];
const methods=['keyboard','touch','mouse','mixed','other','not_reported'];
const settings=['self','work','learning','home','friends','partner','holiday'];
const counts=n=>n===1?'1':n<5?'2-4':n<10?'5-9':n<20?'10-19':'20+';
const range=(values)=>values.length?[Math.min(...values),Math.max(...values)]:null;
const latency=v=>Math.round(v/50)*50;
const metric=(id,unit,values,resolution=1)=>({id,unit,resolution,observedRange:range(values.filter(v=>typeof v==='number'&&Number.isFinite(v)).map(v=>resolution===50?latency(v):v))});
function portableCognition(state){
 const definition=cognitiveDefinition();
 return definition.processes.map(p=>{
  const result=cognitivePerformance(state,{processId:p.id});
  const groups=result.protocols.map(g=>{
   const a=g.administration,ss=g.attempts.map(x=>x.summary);
   let metrics=[];
   if(p.id==='processing-speed'){
    metrics=[metric('correct-responses','count/12',ss.map(s=>s.correct)),metric('median-correct-latency','ms',ss.map(s=>s.medianCorrectMs),50),metric('mad-correct-latency','ms',ss.map(s=>s.madCorrectMs),50)];
   }else if(p.id==='pattern-recognition'){
    metrics=[metric('correct-rule-identifications','count/2',ss.map(s=>s.identification.correct)),metric('correct-instructed-applications','count/12',ss.map(s=>s.application.correct))];
   }else if(LEARNING_PROCESSES.includes(p.id)){
    metrics=g.phase==='delayed'?[metric('delayed-cued-recall','count/6',ss.map(s=>s.delayed.recall.correct)),metric('delayed-recognition','count/6',ss.map(s=>s.delayed.recognition.correct))]:[1,2,3].map(round=>metric('acquisition-round-'+round,'count/6',ss.map(s=>s.rounds[round-1].correct)));
   }else{
    metrics=[metric('exact-sequences','count/6',ss.map(s=>s.exactTrials)),metric('matching-positions','count/24',ss.map(s=>s.positionMatches))];
   }
   const method=a.responseMethod??a.inputMethod;
   return {protocolId:g.variantId,protocolVersion:g.version,protocolLabel:g.label,responseMethod:methods.includes(method)?method:'not_reported',attemptCountBand:counts(g.attemptCount),metrics,
    ...(p.id==='processing-speed'?{deviceContext:['same_device','other_device','not_reported'].includes(a.deviceContext)?a.deviceContext:'not_reported'}:{}),
    ...(p.id==='pattern-recognition'?{ruleOrder:g.ruleOrder.filter(r=>['shape','quantity','both','one'].includes(r))}:{}),
    ...(LEARNING_PROCESSES.includes(p.id)?{formId:g.formId,phase:g.phase,...(g.phase==='delayed'?{delayBand:g.delayBand,acquisitionResponseMethod:a.acquisitionResponseMethod}:{})}:{})};
  });
  return {id:p.id,label:p.label,description:p.description,status:groups.length?'observed_exploratory_performance':p.availableProtocols.length?'no_eligible_records':'not_measured_by_current_protocols',groups};
 });
}
function uniqueValid(raw,validator){
 if(!Array.isArray(raw))return [];
 const n=new Map();for(const r of raw)if(typeof r?.id==='string')n.set(r.id,(n.get(r.id)||0)+1);
 return raw.filter(r=>{try{return n.get(r?.id)===1&&validator(r)}catch{return false}});
}
function rawRows(state,key){
 return state.rawProfile&&Object.hasOwn(state.rawProfile,key)?state.rawProfile[key]:state[key];
}
// Ambiguous latest reports are omitted, not resolved by arbitrary append order.
function latest(rows,key){
 const groups=new Map();
 for(const r of rows){const k=key(r),t=Date.parse(r.recordedAt),g=groups.get(k);
  if(!g||t>g.time)groups.set(k,{time:t,rows:[r]});else if(t===g.time)g.rows.push(r)}
 return [...groups.values()].filter(g=>g.rows.length===1).map(g=>g.rows[0]);
}
function portableContext(state){
 const inquiry=latest(uniqueValid(rawRows(state,'inquiryRecords'),isInquiryRecord),r=>r.contextId);
 const appraisal=latest(uniqueValid(rawRows(state,'explorationRecords'),isExplorationRecord),r=>r.contextId+':'+r.topicId);
 return {referencePeriod:'last_four_weeks_at_time_of_report',inquiryVersion:INQUIRY_VERSION,appraisalVersion:EXPLORATION_VERSION,
  settings:settings.flatMap(contextId=>{
   const record=inquiry.find(r=>r.contextId===contextId);
   const topics=TOPICS.flatMap(t=>{
    const row=record?.responses.find(r=>r.itemId===t.core.id);
    const option=responseFor(row?.responseId);
    const a=appraisal.find(r=>r.contextId===contextId&&r.topicId===t.id);
    const reported=option&&['ordinal','variable'].includes(option.kind)?{statement:t.core.text,response:option.value,responseLabel:option.label}:null;
    const goal=a&&GOALS.find(g=>g.id===a.goal);
    const value=a&&APPRAISALS.find(g=>g.id===a.appraisal);
    // Only substantive explicit choices; never serialize a source record or its identifiers.
    const personalAppraisal=value&&!['declined','not_applicable','uncertain'].includes(a.appraisal)?{id:a.appraisal,label:value.label}:null;
    const preferredGoal=goal&&!['declined','undecided'].includes(a.goal)?{id:a.goal,label:goal.label}:null;
    return reported||personalAppraisal||preferredGoal?[{id:t.id,label:t.label,reported,personalAppraisal,preferredGoal}]:[];
   });
   return topics.length?[{id:contextId,topics}]:[];
  })};
}
export function buildPortablePersonModel(state,{mode='cognitive'}={}){
 if(!PORTABLE_MODES.includes(mode))throw Error('Unknown portable export mode');
 if(!state?.profileId||state.assessmentProfile?.id!==state.profileId)throw Error('No active profile scope');
 return {format:'neuroprofiler.portable-person-model',schemaVersion:PORTABLE_VERSION,mode,
  evidenceStatus:'unvalidated_exploratory',privacy:{directIdentifiersIncluded:false,recordIdentifiersIncluded:false,exactTimestampsIncluded:false,freeTextIncluded:false,rawTaskResponsesIncluded:false,biologicalReportsIncluded:false,anonymityGuaranteed:false},
  ...(mode!=='contextual'?{cognitiveProcesses:portableCognition(state)}:{}),
  ...(mode!=='cognitive'?{contextualSelfReports:portableContext(state)}:{}),
  interpretation:{purpose:'Voluntary personal self-understanding and exploratory adaptation',causalClaim:false,diagnostic:false,populationNorms:false,limitations:['A portable snapshot of selected observations, not a fitted model of innate ability or health.','Missing or unmeasured evidence is not a low score or absence of a trait.','Observed ranges are descriptive across eligible attempts, not confidence intervals. Latency ranges are rounded to the nearest 50 ms; null means unavailable.','Each group preserves its original administration stratum, but detailed device, renderer, voice and language identifiers are intentionally withheld. Do not pool groups or assume equal difficulty.','Association and learning share the same acquisition evidence; do not count them as independent observations. Delayed retrieval depends on interval, language and prior exposure, and delay bands are not validated thresholds.','Context reports are the latest unambiguous substantive responses per setting/topic; dates and followups are withheld. They may be stale and are not objective performance measures.','Do not use for diagnosis, hiring, insurance or other consequential decisions. This data can remain identifying and sensitive even without direct identifiers.']},
 };
}
