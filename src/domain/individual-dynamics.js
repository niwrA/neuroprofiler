/** V9: exploratory momentary observations and observed transitions, not a fitted dynamical system. */
import { CONTEXT_IDS } from './facet-measurement.js';
import { STORED_MISSING_RESPONSES, recordedResponseLabel } from './pilot-response.js';
export const DYNAMICS_VERSION='individual-dynamics-v9';
export const DYNAMICS_INSTRUMENT_VERSION='momentary-pilot.1';
export const DYNAMICS_SCHEMA_VERSION=1;
const levelOptions=(labels)=>labels.map((label,i)=>({id:'level_'+(i+1),label}));
const missing=[{id:'uncertain',label:'Not sure'},{id:'declined',label:'Prefer not to answer'}];
const makeField=(id,label,question,labels,kind='state')=>Object.freeze({id,label,question,kind,options:Object.freeze([...levelOptions(labels),...missing].map(Object.freeze))});
export const DYNAMIC_FIELDS=Object.freeze([
  makeField('energy','Usable energy','How much usable energy do you have right now?',['Very little','Low','Moderate','High','Very high']),
  makeField('fatigue','Fatigue','How fatigued do you feel right now?',['None','Mild','Moderate','High','Very high']),
  makeField('stress','Experienced stress','How much stress do you feel right now?',['None','Mild','Moderate','High','Very high']),
  makeField('motivation','Motivation','How motivated do you feel to engage in your current or next intended activity?',['None','Low','Moderate','High','Very high']),
  makeField('effort','Current mental effort','How much mental effort are you experiencing right now?',['None','Low','Moderate','High','Very high']),
  makeField('sensoryLoad','Sensory load','How much sensory load do you experience in your current setting?',['Very little','Low','Moderate','High','Very high'],'condition'),
  makeField('timePressure','Time pressure','How much time pressure do you experience right now?',['None','Low','Moderate','High','Very high'],'condition'),
]);
export const ACTIVITY_OPTIONS=Object.freeze(['unknown','rest','thinking','physical','social','routine','mixed','other']);
export const MAX_TRANSITION_HOURS=6;
const id=()=>globalThis.crypto?.randomUUID?.()||'moment-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const iso=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value;
export function createMoment({contextId,activity='unknown',answers={},note='',consent,recordedAt=new Date().toISOString(),sessionId=id()}={}){
  if(consent!==true)throw Error('Explicit local logging consent is required');
  if(!CONTEXT_IDS.includes(contextId))throw RangeError('Unknown setting');
  if(!ACTIVITY_OPTIONS.includes(activity))throw RangeError('Unknown activity');
  if(!iso(recordedAt))throw TypeError('Expected a canonical UTC recording timestamp');
  if(typeof sessionId!=='string'||!sessionId.trim())throw TypeError('Session identifier required');
  if(typeof note!=='string'||note.length>1000)throw RangeError('Note must be at most 1000 characters');
  if(!answers||typeof answers!=='object'||Array.isArray(answers))throw TypeError('Invalid answers');
  for(const key of Object.keys(answers))if(!DYNAMIC_FIELDS.some(f=>f.id===key))throw RangeError('Unknown field: '+key);
  const responses=DYNAMIC_FIELDS.map(f=>{
    const responseId=answers[f.id]??'unanswered';
    if(!recordedResponseLabel(f.options,responseId))throw RangeError('Invalid response for '+f.id);
    return {fieldId:f.id,responseId,kind:responseId.startsWith('level_')?'ordinal':'missing'};
  });
  if(!responses.some(r=>r.kind==='ordinal'))throw Error('Record at least one substantive response');
  return {id:sessionId,schemaVersion:DYNAMICS_SCHEMA_VERSION,modelVersion:DYNAMICS_VERSION,instrumentVersion:DYNAMICS_INSTRUMENT_VERSION,origin:'momentary_self_report',recordedAt,contextId,activity,responses,note:note.trim(),consent:{localDynamicsLog:true,at:recordedAt}};
}
export function isValidMoment(m){
  try{
    if(!m||m.schemaVersion!==DYNAMICS_SCHEMA_VERSION||m.modelVersion!==DYNAMICS_VERSION||m.instrumentVersion!==DYNAMICS_INSTRUMENT_VERSION||m.origin!=='momentary_self_report'||m.consent?.localDynamicsLog!==true||m.consent.at!==m.recordedAt||!Array.isArray(m.responses)||m.responses.length!==DYNAMIC_FIELDS.length||new Set(m.responses.map(r=>r.fieldId)).size!==DYNAMIC_FIELDS.length)return false;
    const rebuilt=createMoment({contextId:m.contextId,activity:m.activity,recordedAt:m.recordedAt,sessionId:m.id,note:m.note,consent:true,answers:Object.fromEntries(m.responses.map(r=>[r.fieldId,r.responseId]))});
    return rebuilt.responses.every(r=>m.responses.some(o=>o.fieldId===r.fieldId&&o.responseId===r.responseId&&o.kind===r.kind));
  }catch{return false;}
}
export function loadMoments(profile){
  const seen=new Set();
  return Array.isArray(profile?.dynamicMoments)?profile.dynamicMoments.filter(m=>isValidMoment(m)&&!seen.has(m.id)&&seen.add(m.id)):[];
}
export function appendMoment(moments,moment){
  if(!Array.isArray(moments)||!isValidMoment(moment))throw TypeError('Invalid moment');
  if(moments.some(m=>m?.id===moment.id))throw Error('Duplicate moment ID');
  return [...moments,moment];
}
const sorted=moments=>loadMoments({dynamicMoments:moments}).slice().sort((a,b)=>a.recordedAt.localeCompare(b.recordedAt)||a.id.localeCompare(b.id));
const response=(moment,fieldId)=>moment.responses.find(r=>r.fieldId===fieldId);
const ordinal=r=>r?.kind==='ordinal'?Number(r.responseId.slice(6)):null;
export function observedTimeline(moments,{fieldId='energy',contextId='all'}={}){
  if(!Array.isArray(moments))throw TypeError('Expected moments array');
  const field=DYNAMIC_FIELDS.find(f=>f.id===fieldId);
  if(!field)throw RangeError('Unknown field');
  if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw RangeError('Unknown context');
  return sorted(moments).filter(m=>contextId==='all'||m.contextId===contextId).map(m=>{
    const r=response(m,fieldId);
    return {id:m.id,recordedAt:m.recordedAt,contextId:m.contextId,activity:m.activity,responseId:r.responseId,label:recordedResponseLabel(field.options,r.responseId),kind:r.kind};
  });
}
/** Only consecutive records in the complete log are eligible. Missing values and
 * intervening contexts break a pair rather than being silently bridged. */
export function observedTransitions(moments,{fieldId='energy',contextId='all'}={}){
  if(!Array.isArray(moments))throw TypeError('Expected moments array');
  if(!DYNAMIC_FIELDS.some(f=>f.id===fieldId))throw RangeError('Unknown field');
  if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw RangeError('Unknown context');
  const records=sorted(moments),pairs=[];
  const tiedTimes=new Set(records.filter((record,i)=>i>0&&record.recordedAt===records[i-1].recordedAt).map(record=>record.recordedAt));
  const excluded={sameTimestamp:0,ambiguousOrder:0,longGap:0,missing:0,differentContext:0,outsideFilter:0};
  const counts={higher:0,same:0,lower:0};
  for(let i=1;i<records.length;i++){
    const a=records[i-1],b=records[i];
    // IDs can stabilize display order, never decide which report is the endpoint.
    if(a.recordedAt===b.recordedAt){excluded.sameTimestamp++;continue;}
    if(tiedTimes.has(a.recordedAt)||tiedTimes.has(b.recordedAt)){excluded.ambiguousOrder++;continue;}
    if(contextId!=='all'&&(a.contextId!==contextId||b.contextId!==contextId)){excluded.outsideFilter++;continue;}
    const hours=(Date.parse(b.recordedAt)-Date.parse(a.recordedAt))/3600000;
    if(hours>MAX_TRANSITION_HOURS){excluded.longGap++;continue;}
    if(a.contextId!==b.contextId){excluded.differentContext++;continue;}
    const x=ordinal(response(a,fieldId)),y=ordinal(response(b,fieldId));
    if(x===null||y===null){excluded.missing++;continue;}
    const direction=y>x?'higher':y<x?'lower':'same';
    counts[direction]++;
    pairs.push({fromId:a.id,toId:b.id,fromAt:a.recordedAt,toAt:b.recordedAt,elapsedMinutes:Math.round(hours*60*1000)/1000,contextId:a.contextId,fromResponseId:response(a,fieldId).responseId,toResponseId:response(b,fieldId).responseId,direction});
  }
  return {fieldId,contextId,counts,pairs,excluded,maxGapHours:MAX_TRANSITION_HOURS,interpretation:'Observed ordinal transitions between adjacent records only. Tied timestamps interrupt the sequence. Six hours is a pilot display rule, not a validated physiological timescale. Pairs can overlap and are not independent; there is no interpolation, rate, prediction or causal estimate.'};
}
export function simultaneousReports(moments,{first='energy',second='effort',contextId='all'}={}){
  if(first===second)throw RangeError('Choose two different fields');
  if(!DYNAMIC_FIELDS.some(f=>f.id===first)||!DYNAMIC_FIELDS.some(f=>f.id===second))throw RangeError('Unknown field');
  if(!Array.isArray(moments))throw TypeError('Expected moments array');
  if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw RangeError('Unknown context');
  const selected=sorted(moments).filter(m=>contextId==='all'||m.contextId===contextId);
  const cells=Array.from({length:5},()=>Array(5).fill(0));
  let paired=0,missing=0;
  for(const m of selected){
    const x=ordinal(response(m,first)),y=ordinal(response(m,second));
    if(x===null||y===null){missing++;continue;}
    cells[x-1][y-1]++;paired++;
  }
  return {first,second,contextId,cells,paired,missing,interpretation:'Counts of two reports from the same check-in. No correlation coefficient or causal effect is estimated; context and selection effects may explain patterns.'};
}
export function dynamicsInstrumentDraft(){
  return {modelVersion:DYNAMICS_VERSION,instrumentVersion:DYNAMICS_INSTRUMENT_VERSION,status:'unvalidated_momentary_pilot',fields:DYNAMIC_FIELDS,activities:ACTIVITY_OPTIONS,contexts:CONTEXT_IDS,storedMissingResponses:STORED_MISSING_RESPONSES,transitionDisplayRule:{maxHours:MAX_TRANSITION_HOURS,adjacentCompleteLog:true,sameContext:true,uniqueTimestampEndpoints:true,noImputation:true},limitations:['Self-reported present state, not measured neural activity.','Recording time is device-reported UTC.','No automatic passive collection or prediction.','No empirically fitted dynamics or scientific validation.']};
}
