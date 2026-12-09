/** Descriptive only: separate outcomes, prior exposure and explicit planned slots. */
import {ANCHORS,anchorRows,anchorReferences,reviewProgramme,matchesAnchorReference} from './longitudinal-programme.js';
import {loadAnchorStarts,rawAnchorStarts} from './anchor-start-exposure.js';
import {summarizeRecall} from './sequence-recall.js';
import {summarizeResponse} from './response-speed.js';
import {resolvePreTaskLink} from './pre-task-context.js';
import {temporalContextView} from './task-temporal-context.js';
const iso=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;
const id=(kind,recordId)=>JSON.stringify([kind,recordId]);
const protocolKey=r=>JSON.stringify([r.kind,r.variantId,r.version]);
function administration(r){
 const a=r.administration,keys=r.kind==='recall'?['renderer','responseMethod']:['renderer','timingMethod','inputMethod','deviceContext'];
 if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==keys.length||keys.some(k=>!Object.hasOwn(a,k)||typeof a[k]!=='string'||!a[k]))return null;
 return Object.fromEntries(keys.map(k=>[k,a[k]]));
}
function timing(r,admin){
 const protocol=protocolKey(r),group=JSON.stringify([protocol,admin]);
 return {key:id(r.kind,r.id),protocolKey:protocol,groupKey:group,startedAt:new Date(r.startedAt).toISOString(),...(r.recordedAt?{recordedAt:new Date(r.recordedAt).toISOString(),practiceTrials:r.trials.filter(t=>t.practice).length}:{})};
}
export function countPriorExposure(point,saved,unmatched){
 const start=Date.parse(point.startedAt);
 const count=compatible=>{
  const others=saved.filter(r=>r.key!==point.key&&compatible(r));
  const preceding=others.filter(r=>Date.parse(r.recordedAt)<start);
  return {completedAttempts:preceding.length,completedPracticeTrials:preceding.reduce((n,r)=>n+r.practiceTrials,0),unmatchedStarts:unmatched.filter(r=>r.key!==point.key&&compatible(r)&&Date.parse(r.startedAt)<start).length,overlappingOrTiedSavedAttempts:others.filter(r=>Date.parse(r.startedAt)<=start&&Date.parse(r.recordedAt)>=start).length};
 };
 return {sameProtocol:count(r=>r.protocolKey===point.protocolKey),sameAdministration:count(r=>r.protocolKey===point.protocolKey&&r.groupKey===point.groupKey)};
}
export function buildOutcomeSeries(state,{programmeId,programmes,now}){
 if(!iso(now)||!(programmeId===null||typeof programmeId==='string'&&programmeId.length))throw Error('Invalid outcome series scope or clock');
 const selected=programmeId===null?null:programmes.find(p=>p.id===programmeId);
 if(programmeId!==null&&!selected)throw Error('Unknown or unavailable programme');
 const at=Date.parse(now),raw=state.rawProfile??state;
 const rows=anchorRows(state).filter(r=>ANCHORS.some(a=>a.kind===r.kind&&a.id===r.variantId&&a.version===r.version));
 const futureSaved=rows.filter(r=>Date.parse(r.recordedAt)>at).length;
 const observed=rows.filter(r=>Date.parse(r.recordedAt)<=at);
 const supported=observed.map(r=>({r,admin:administration(r)})).filter(x=>x.admin).map(x=>({...x,timing:timing(x.r,x.admin)}));
 const saved=supported.map(x=>x.timing),supportedKeys=new Set(saved.map(x=>x.key));
 const refs=anchorReferences(state).filter(r=>Date.parse(r.recordedAt)<=at);
 const refByKey=new Map(refs.map(r=>[id(r.kind,r.recordId),r]));
 const rawIds=new Set();
 for(const kind of ['recall','response']){
  const source=raw[kind+'Records'];
  if(Array.isArray(source))for(const r of source)if(typeof r?.id==='string')rawIds.add(id(kind,r.id));
 }
 const savedByKey=new Map(rows.map(r=>[id(r.kind,r.id),r]));
 const markers=loadAnchorStarts(state),rawMarkers=rawAnchorStarts(state);
 let futureStarts=0,conflictingStarts=0;const unmatched=[];
 for(const marker of markers){
  if(Date.parse(marker.startedAt)>at){futureStarts++;continue}
  const key=id(marker.kind,marker.id),r=savedByKey.get(key),a=administration(marker);
  if(r){
   const b=administration(r);
   if(!a||!b||marker.variantId!==r.variantId||marker.version!==r.version||Date.parse(marker.startedAt)!==Date.parse(r.startedAt)||JSON.stringify(a)!==JSON.stringify(b))conflictingStarts++;
   continue; // matching saved outcome (even if future) is never an independent marker count
  }
  if(rawIds.has(key)||!a){conflictingStarts++;continue}
  unmatched.push(timing(marker,a));
 }
 const links=new Map(),slots=[];
 for(const programme of (selected?[selected]:programmes)){
  const review=reviewProgramme(programme,refs,now);
  for(const occurrence of review.occurrences){
   for(const anchor of programme.anchors){
    const link=occurrence.links.find(l=>l.record.variantId===anchor.id&&l.record.kind===anchor.kind&&l.record.version===anchor.version);
    const key=link?id(link.record.kind,link.record.recordId):null;
    const source=key?refByKey.get(key):null;
    const resolved=!!(link&&source&&matchesAnchorReference(link.record,source));
    const status=!link?'not_linked':!resolved?'source_unavailable':!supportedKeys.has(key)?'administration_excluded':'available';
    if(status==='available')links.set(key,{programmeId:programme.id,occurrenceId:occurrence.id,plannedLocalTime:occurrence.plannedLocalTime,plannedUtc:occurrence.plannedUtc,zone:occurrence.zone,timing:link.timing});
    if(selected)slots.push({occurrenceId:occurrence.id,plannedLocalTime:occurrence.plannedLocalTime,plannedUtc:occurrence.plannedUtc,zone:occurrence.zone,occurrenceStatus:occurrence.status,variantId:anchor.id,recordId:link?.record.recordId??null,status});
   }
  }
 }
 const groups=new Map();
 for(const {r,admin,timing:t} of supported.sort((a,b)=>Date.parse(a.timing.startedAt)-Date.parse(b.timing.startedAt)||a.timing.key.localeCompare(b.timing.key))){
  const link=links.get(t.key)??null;if(selected&&!link)continue;
  if(!groups.has(t.groupKey))groups.set(t.groupKey,{id:t.groupKey,kind:r.kind,variantId:r.variantId,version:r.version,administration:admin,points:[]});
  const point={kind:r.kind,recordId:r.id,variantId:r.variantId,version:r.version,startedAt:t.startedAt,recordedAt:t.recordedAt,administration:admin,outcome:r.kind==='recall'?{...summarizeRecall(r.trials),effort:r.effort}:summarizeResponse(r.trials),temporalContext:temporalContextView(r),preTask:resolvePreTaskLink(state,r.preTaskLink,r.startedAt),priorExposure:countPriorExposure(t,saved,unmatched),link};
  groups.get(t.groupKey).points.push(point);
 }
 return {asOf:now,programmeId,groups:[...groups.values()],slots,excluded:{futureSaved,futureStarts,unsupportedAdministration:observed.length-supported.length,conflictingStarts,excludedStartMarkers:Array.isArray(rawMarkers)?rawMarkers.length-markers.length:null},status:'descriptive',practiceSeparated:false,cycleSeparated:false,completeExposureHistory:false,limitations:['Only validated saved visual anchors are included; ambiguous or malformed records are withheld, not replaced.','Counts use the current retained evidence in the whole local profile, not a complete exposure history or historical replay.','Matching start markers are not counted twice. An unmatched marker does not establish stimulus delivery or trial count.','Identical reported administration does not establish identical hardware or task difficulty.','No adjusted practice or daily/weekly effect, causal estimate, cognitive capacity or diagnostic interpretation.']};
}
