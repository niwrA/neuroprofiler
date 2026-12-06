import { STORED_MISSING_RESPONSES, recordedResponseOptions, recordedResponseLabel } from './pilot-response.js';
/** V8: independent, occasion-specific self-report facets. No composite score or causal inference. */
export const FACET_MODEL_VERSION = 'multidimensional-v8';
export const FACET_INSTRUMENT_VERSION = '0.1.0-pilot.1';
export const FACET_SCHEMA_VERSION = 1;
export const FACETS = Object.freeze([
  { id:'capacity', label:'Perceived capacity', definition:'What the person believes they could do in the specific situation, not an objective capacity test.' },
  { id:'preference', label:'Preference', definition:'How appealing the activity was, independently of capability or outcome.' },
  { id:'effort', label:'Experienced effort', definition:'How much mental effort it took; high effort is not necessarily a problem.' },
  { id:'behavior', label:'Reported behavior', definition:'What the person reports actually doing in that occasion, not observed performance.' },
  { id:'consequence', label:'After-effect', definition:'A reported change in usable energy after the activity; not a causal estimate.' },
  { id:'conditions', label:'Conditions', definition:'Context and state in the situation; descriptors, not ability scores.' },
]);
const levels = (a,b,c,d,e) => [a,b,c,d,e].map((label,index)=>({id:'level_'+(index+1),label}));
const scale = {
  capacity: levels('Not at all','A little','Partly','Mostly','Fully'),
  preference: levels('Not appealing at all','Slightly appealing','Moderately appealing','Very appealing','Extremely appealing'),
  effort: levels('No noticeable effort','A little effort','Moderate effort','Much effort','Very much effort'),
  behavior: levels('Not at all','A little of what I intended','About half of what I intended','Most of what I intended','All of what I intended'),
  consequence: levels('Much less usable energy','Somewhat less usable energy','About the same','Somewhat more usable energy','Much more usable energy'),
};
const prompts = {
  focus:{
    label:'Sustained attention',constructId:'focus',activity:'Think of one recent occasion when you intended to stay with a task.',
    capacity:'In that situation, to what extent did you feel able to stay with the task?',
    preference:'How appealing was staying with that task, regardless of how easy it was?',
    effort:'How much mental effort did staying with the task require?',
    behavior:'How much of your intended time did you actually stay with the task?',
    consequence:'Shortly after that task, how was your usable energy compared with just before it?',
  },
  social:{
    label:'Social interaction',constructId:'sociability',activity:'Think of one recent occasion when you intended to interact with one or more people.',
    capacity:'In that situation, to what extent did you feel able to participate in the interaction as you wanted?',
    preference:'How appealing was taking part in that interaction, regardless of how easy it was?',
    effort:'How much mental effort did participating in the interaction require?',
    behavior:'To what extent did you actually participate as you intended?',
    consequence:'Shortly after the interaction, how was your usable energy compared with just before it?',
  },
  change:{
    label:'Adjusting to change',constructId:'change',activity:'Think of one recent occasion when an unexpected change required you to adjust a plan.',
    capacity:'In that situation, to what extent did you feel able to adjust your actions to the changed plan?',
    preference:'How appealing was making that adjustment, regardless of how easy it was?',
    effort:'How much mental effort did adjusting require?',
    behavior:'To what extent did you actually make the adjustment you intended?',
    consequence:'Shortly after making the adjustment, how was your usable energy compared with just before it?',
  },
};
const missing = [{id:'uncertain',label:'Not sure / cannot recall'},{id:'not_applicable',label:'Not applicable / no opportunity'},{id:'declined',label:'Prefer not to answer'}];
const responseFacets=FACETS.filter(f=>f.id!=='conditions');
export const FACET_TOPICS = Object.freeze(Object.entries(prompts).map(([id,p])=>Object.freeze({
  id,label:p.label,constructId:p.constructId,activity:p.activity,referencePeriod:'one recalled occasion in the last seven days',
  items:Object.freeze(responseFacets.map(f=>Object.freeze({id:id+'.'+f.id+'.pilot1',facetId:f.id,label:f.label,question:p[f.id],options:Object.freeze([...scale[f.id],...missing].map(x=>Object.freeze({...x})))}))),
})));
export const CONDITION_FIELDS = Object.freeze([
  {id:'timePressure',label:'Time pressure',options:['unknown','low','medium','high']},
  {id:'sensoryLoad',label:'Sensory load',options:['unknown','low','medium','high']},
  {id:'socialDemand',label:'Social demand',options:['unknown','low','medium','high']},
  {id:'fatigueBefore',label:'Fatigue before activity',options:['unknown','low','medium','high']},
  {id:'autonomy',label:'Freedom to choose how to act',options:['unknown','low','medium','high']},
  {id:'support',label:'Help or accommodations used',options:['unknown','none','some','substantial']},
  {id:'opportunity',label:'Opportunity to do what you intended',options:['unknown','limited','partial','sufficient']},
]);
export const CONTEXT_IDS = Object.freeze(['self','work','learning','home','friends','partner','holiday']);
const isIsoDate = value => typeof value==='string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value));
const isDate = value => {
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const parsed=new Date(value+'T00:00:00Z');
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value;
};
const createId=()=>globalThis.crypto?.randomUUID?.()||'facet-'+Date.now()+'-'+Math.random().toString(36).slice(2);
export function createFacetSession({topicId,contextId,occasionDate,recordedAt=new Date().toISOString(),id=createId(),answers={},conditions={},note='',consent}={}) {
  const topic=FACET_TOPICS.find(t=>t.id===topicId);
  if(!topic)throw new RangeError('Unknown pilot topic');
  if(consent!==true)throw new Error('Explicit consent is required');
  if(!CONTEXT_IDS.includes(contextId))throw new RangeError('Unknown context');
  if(!isIsoDate(recordedAt)||!isDate(occasionDate))throw new TypeError('Valid recording and occasion dates required');
  const recordedDate=recordedAt.slice(0,10);
  if(!isDate(recordedDate))throw new TypeError('Invalid recording date');
  const ageDays=(Date.parse(recordedDate+'T00:00:00Z')-Date.parse(occasionDate+'T00:00:00Z'))/86400000;
  if(ageDays<0||ageDays>6)throw new RangeError('Choose an occasion within the seven calendar days ending on the recording date (UTC)');
  if(typeof id!=='string'||!id.trim())throw new TypeError('Session identifier required');
  if(typeof note!=='string'||note.length>1000)throw new RangeError('Note must be at most 1000 characters');
  if(!answers||typeof answers!=='object'||Array.isArray(answers)||!conditions||typeof conditions!=='object'||Array.isArray(conditions))throw new TypeError('Invalid answers or conditions');
  for(const key of Object.keys(answers))if(!topic.items.some(i=>i.facetId===key))throw new RangeError('Unknown facet: '+key);
  const responses=topic.items.map(item=>{
    const value=answers[item.facetId]??'unanswered';
    if(!recordedResponseLabel(item.options,value))throw new RangeError('Invalid response for '+item.facetId);
    return {sessionId:id,itemId:item.id,facetId:item.facetId,responseId:value,responseKind:value.startsWith('level_')?'ordinal':'missing'};
  });
  const resultConditions={};
  for(const [key,value] of Object.entries(conditions)){
    const field=CONDITION_FIELDS.find(f=>f.id===key);
    if(!field||!field.options.includes(value))throw new RangeError('Invalid condition: '+key);
    resultConditions[key]=value;
  }
  for(const field of CONDITION_FIELDS)resultConditions[field.id]??='unknown';
  if(!responses.some(r=>r.responseKind==='ordinal')&&!Object.values(resultConditions).some(v=>v!=='unknown'))throw new Error('Record at least one substantive response or condition');
  return {id,schemaVersion:FACET_SCHEMA_VERSION,modelVersion:FACET_MODEL_VERSION,instrumentVersion:FACET_INSTRUMENT_VERSION,topicId,constructId:topic.constructId,contextId,occasionDate,recordedAt,consent:{localFacetLog:true,at:recordedAt},origin:'retrospective_self_report',responses,conditions:resultConditions,note:note.trim()};
}
export function isValidFacetSession(s) {
  try {
    if(!s||s.schemaVersion!==FACET_SCHEMA_VERSION||s.modelVersion!==FACET_MODEL_VERSION||s.instrumentVersion!==FACET_INSTRUMENT_VERSION||s.origin!=='retrospective_self_report'||s.consent?.localFacetLog!==true||s.consent.at!==s.recordedAt||!Array.isArray(s.responses))return false;
    const topic=FACET_TOPICS.find(t=>t.id===s.topicId);
    if(!topic||topic.constructId!==s.constructId||s.responses.length!==topic.items.length||new Set(s.responses.map(r=>r.facetId)).size!==topic.items.length)return false;
    const rebuilt=createFacetSession({id:s.id,topicId:s.topicId,contextId:s.contextId,occasionDate:s.occasionDate,recordedAt:s.recordedAt,consent:true,answers:Object.fromEntries(s.responses.map(r=>[r.facetId,r.responseId])),conditions:s.conditions,note:s.note});
    return rebuilt.responses.every(r=>s.responses.some(original=>original.sessionId===r.sessionId&&original.itemId===r.itemId&&original.facetId===r.facetId&&original.responseId===r.responseId&&original.responseKind===r.responseKind));
  } catch {return false;}
}
export function loadFacetSessions(profile) {
  if(!Array.isArray(profile?.facetSessions))return [];
  const seen=new Set();
  return profile.facetSessions.filter(s=>isValidFacetSession(s)&&!seen.has(s.id)&&seen.add(s.id));
}
export function appendFacetSession(sessions,session) {
  if(!Array.isArray(sessions)||!isValidFacetSession(session))throw new TypeError('Invalid facet session');
  if(sessions.some(s=>s.id===session.id))throw new Error('Duplicate facet session ID');
  return [...sessions,session];
}
export function summarizeFacets(sessions,{topicId,contextId='all'}={}) {
  const topic=FACET_TOPICS.find(t=>t.id===topicId);
  if(!topic)throw new RangeError('Unknown pilot topic');
  if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw new RangeError('Unknown context');
  if(!Array.isArray(sessions))throw new TypeError('Expected sessions array');
  const selected=loadFacetSessions({facetSessions:sessions}).filter(s=>s.topicId===topicId&&(contextId==='all'||s.contextId===contextId))
    .sort((a,b)=>a.occasionDate.localeCompare(b.occasionDate)||Date.parse(a.recordedAt)-Date.parse(b.recordedAt));
  const facets=topic.items.map(item=>{
    const answers=selected.flatMap(s=>s.responses.filter(r=>r.itemId===item.id));
    const valid=answers.filter(r=>r.responseKind==='ordinal');
    const counts=recordedResponseOptions(item.options).map(o=>({id:o.id,label:o.label,count:answers.filter(r=>r.responseId===o.id).length}));
    const latest=answers.at(-1);
    return {facetId:item.facetId,label:item.label,answered:valid.length,missing:answers.length-valid.length,counts,latest:latest?recordedResponseLabel(item.options,latest.responseId):null};
  });
  return {topicId,contextId,sessionCount:selected.length,distinctOccasionDates:new Set(selected.map(s=>s.occasionDate)).size,facets,
    interpretation:'Ordered-category counts only. No averages, composite, cross-facet scale or normative interpretation. Reports on the same day may refer to the same event; independent observations are not established.'};
}
export function facetInstrumentDraft() {
  return {modelVersion:FACET_MODEL_VERSION,instrumentVersion:FACET_INSTRUMENT_VERSION,status:'unvalidated_pilot',facets:FACETS,topics:FACET_TOPICS,conditionFields:CONDITION_FIELDS,contextIds:CONTEXT_IDS,storedMissingResponses:STORED_MISSING_RESPONSES,
    referencePeriod:'One recalled occasion in the last seven UTC calendar days, including today.',
    restrictions:['No objective capacity measurement.','No migration from legacy ratings.','No diagnosis, causal inference or composite score.','Independent empirical review and validation are required.']};
}
