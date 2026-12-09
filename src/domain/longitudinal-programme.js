import {temporalContextView} from './task-temporal-context.js';
/** Longitudinal calendar, explicit anchor links and descriptive coverage.
 * Local civil time is resolved rather than silently shifted. No psychometric or causal claims. */
import {RECALL_VERSION,loadRecallRecords} from './sequence-recall.js';
import {RESPONSE_VERSION,loadResponseRecords} from './response-speed.js';
export const PROGRAMME_VERSION='longitudinal-programme.1';
export const ANCHORS=Object.freeze([
 {id:'digit-recall.visual.self-paced.v1',kind:'recall',version:RECALL_VERSION,label:'Visual recall'},
 {id:'digit-recall.visual.reverse.self-paced.v1',kind:'recall',version:RECALL_VERSION,label:'Visual reverse recall'},
 {id:'simple-visual.v1',kind:'response',version:RESPONSE_VERSION,label:'Simple visual reaction'},
 {id:'choice-visual.v1',kind:'response',version:RESPONSE_VERSION,label:'Two-choice visual reaction'}
]);
const MINUTE=60000,DAY=86400000;
const iso=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;
const keys=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const unique=(v,min,max,check)=>Array.isArray(v)&&v.length>=min&&v.length<=max&&new Set(v).size===v.length&&v.every(check);
const dateOk=d=>typeof d==='string'&&/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const timeOk=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const addDays=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*DAY).toISOString().slice(0,10);
const formatters=new Map(),resolutions=new Map();
const createFormatter=zone=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
function formatter(zone){if(!formatters.has(zone)){if(formatters.size>=64)formatters.clear();formatters.set(zone,createFormatter(zone))}return formatters.get(zone)}
function civilParts(f,t){const p=Object.fromEntries(f.formatToParts(new Date(t)).map(x=>[x.type,x.value]));return {date:p.year+'-'+p.month+'-'+p.day,time:p.hour+':'+p.minute,second:p.second}}
function validZone(zone){try{return typeof zone==='string'&&zone.length<=100&&(/^[A-Za-z_]+(?:\/[A-Za-z0-9_+\-]+)+$/.test(zone)||zone==='UTC')&&!!formatter(zone)}catch{return false}}
export function resolveCivil({date,time,zone}){
 if(!dateOk(date)||!timeOk(time)||!validZone(zone))throw Error('Invalid civil slot');
 const key=zone+'|'+date+'|'+time;if(resolutions.has(key))return structuredClone(resolutions.get(key));
 const f=formatter(zone),target=Date.parse(date+'T'+time+':00Z'),offsets=new Set();
 // Sample offsets on both sides of the target over three days; contemporary IANA
 // transitions are represented by distinct offsets. Validate exact roundtrip.
 for(let h=-36;h<=36;h+=3){const t=target+h*3600000,p=civilParts(f,t);offsets.add(Date.parse(p.date+'T'+p.time+':'+p.second+'Z')-t)}
 const candidates=[...offsets].map(o=>target-o).filter(t=>{const p=civilParts(f,t);return p.date===date&&p.time===time&&p.second==='00'}).sort((a,b)=>a-b).map(t=>new Date(t).toISOString());
 const result={status:candidates.length===1?'unique':candidates.length?'ambiguous':'nonexistent',candidates};if(resolutions.size>=10000)resolutions.clear();resolutions.set(key,result);return structuredClone(result);
}
export function normalizeSchedule(r){
 if(!keys(r,['startDate','weeks','zone','weekdays','localTimes','windowMinutes','protocolIds'])||!dateOk(r.startDate)||!Number.isInteger(r.weeks)||r.weeks<4||r.weeks>12||!validZone(r.zone)||!unique(r.weekdays,1,7,x=>Number.isInteger(x)&&x>=1&&x<=7)||!unique(r.localTimes,1,6,timeOk)||!Number.isInteger(r.windowMinutes)||r.windowMinutes<5||r.windowMinutes>120||!unique(r.protocolIds,1,4,x=>ANCHORS.some(a=>a.id===x)))throw Error('Invalid schedule');
 if(!dateOk(addDays(r.startDate,r.weeks*7-1)))throw Error('Schedule outside supported dates');
 const times=[...r.localTimes].sort(),mins=times.map(x=>Number(x.slice(0,2))*60+Number(x.slice(3)));
 // Prevent overlapping ordinary civil-time windows, including midnight.
 const gaps=mins.map((v,i)=>(i===mins.length-1?mins[0]+1440:mins[i+1])-v);
 if(gaps.some(g=>g<=2*r.windowMinutes))throw Error('Scheduled windows overlap');
 return {...r,weekdays:[...r.weekdays].sort((a,b)=>a-b),localTimes:times,protocolIds:[...r.protocolIds]};
}
export const nominalCount=request=>request.weeks*request.weekdays.length*request.localTimes.length;
function civilSlots(request){
 const r=normalizeSchedule(request),slots=[];
 for(let i=0;i<r.weeks*7;i++){const date=addDays(r.startDate,i),weekday=new Date(date+'T00:00:00Z').getUTCDay()||7;if(!r.weekdays.includes(weekday))continue;
 for(const time of r.localTimes)slots.push({date,time,id:date+'T'+time,zone:r.zone})}
 return slots;
}
function validateUtcWindows(occurrences,windowMinutes){
 const uniqueSlots=occurrences.filter(o=>o.plannedUtc);
 for(let i=1;i<uniqueSlots.length;i++)if(Date.parse(uniqueSlots[i].plannedUtc)-Date.parse(uniqueSlots[i-1].plannedUtc)<=2*windowMinutes*MINUTE)throw Error('Scheduled UTC windows overlap at a timezone transition');
}
export function calendar(request){
 const occurrences=civilSlots(request).map(({date,time,id,zone})=>{
  const x=resolveCivil({date,time,zone});
  return {id,plannedLocalTime:id,zone,resolution:x.status,plannedUtc:x.status==='unique'?x.candidates[0]:null,links:[],skippedAt:null,skipTransitionCount:null};
 });
 validateUtcWindows(occurrences,request.windowMinutes);return occurrences;
}
// Legacy rows have no timezone-data version. Frozen times are only plausible
// read-only evidence, not proof the old rule was correct.
function frozenCalendar(request,occurrences){
 const slots=civilSlots(request);
 if(occurrences.length!==slots.length)throw Error('Invalid stored schedule');
 for(let i=0;i<slots.length;i++){
  const o=occurrences[i],s=slots[i];
  if(o?.id!==s.id||o.plannedLocalTime!==s.id||o.zone!==s.zone)throw Error('Invalid stored civil slot');
  if(o.resolution==='unique'){
   const offset=(Date.parse(s.id+':00Z')-Date.parse(o.plannedUtc))/MINUTE;
   if(!iso(o.plannedUtc)||!Number.isInteger(offset)||Math.abs(offset)>14*60)throw Error('Invalid stored UTC instant');
  }else if(!['ambiguous','nonexistent'].includes(o.resolution)||o.plannedUtc!==null)throw Error('Invalid stored unavailable slot');
 }
 validateUtcWindows(occurrences,request.windowMinutes);
}
export function createProgramme({id,createdAt,request}){
 if(typeof id!=='string'||!id||!iso(createdAt))throw Error('Invalid programme identity');
 const r=normalizeSchedule(request),occurrences=calendar(r),first=occurrences.find(o=>o.plannedUtc);
 if(!first||Date.parse(first.plannedUtc)<Date.parse(createdAt))throw Error('Choose a programme whose first unique slot is not in the past');
 return {id,version:PROGRAMME_VERSION,createdAt,request:r,anchors:r.protocolIds.map(id=>({...ANCHORS.find(a=>a.id===id)})),status:'active',transitions:[],occurrences};
}
const refKey=r=>r.kind+':'+r.recordId;
export const matchesAnchorReference=(a,b)=>a.kind===b.kind&&a.recordId===b.recordId&&a.variantId===b.variantId&&a.version===b.version&&a.startedAt===b.startedAt&&a.recordedAt===b.recordedAt;
function uniqueRows(raw,key,load){
 const counts=new Map();for(const r of Array.isArray(raw[key])?raw[key]:[])if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 return load(raw).filter(r=>counts.get(r.id)===1);
}
export function anchorRows(profile){
 const raw=profile?.rawProfile??profile??{};
 return [...uniqueRows(raw,'recallRecords',loadRecallRecords).map(r=>({...r,kind:'recall'})),...uniqueRows(raw,'responseRecords',loadResponseRecords).map(r=>({...r,kind:'response'}))];
}
function taskRefs(profile){
 return anchorRows(profile).map(r=>({kind:r.kind,recordId:r.id,variantId:r.variantId,version:r.version,startedAt:new Date(r.startedAt).toISOString(),recordedAt:new Date(r.recordedAt).toISOString()}));
}
export function anchorReferences(profile){return taskRefs(profile).filter(r=>ANCHORS.some(a=>a.id===r.variantId&&a.kind===r.kind&&a.version===r.version))}
const nowMs=now=>{if(!iso(now))throw Error('Invalid clock');return Date.parse(now)};
const latestTime=p=>Math.max(Date.parse(p.createdAt),...p.transitions.map(t=>Date.parse(t.at)),...p.occurrences.flatMap(o=>[...o.links.map(l=>Date.parse(l.linkedAt)),...(o.skippedAt?[Date.parse(o.skippedAt)]:[])]));
export function transitionProgramme(p,{type,now,confirmed}){
 const t=nowMs(now);if(confirmed!==true||t<latestTime(p)||!['pause','resume','stop'].includes(type)||p.status==='stopped'||(type==='pause'&&p.status!=='active')||(type==='resume'&&p.status!=='paused'))throw Error('Invalid programme transition');
 return {...p,status:type==='pause'?'paused':type==='resume'?'active':'stopped',transitions:[...p.transitions,{type,at:now}]};
}
function statusAt(p,t){let status='active';for(const x of p.transitions){if(Date.parse(x.at)>t)break;status=x.type==='pause'?'paused':x.type==='resume'?'active':'stopped'}return status}
function bounds(p,o){const t=Date.parse(o.plannedUtc),w=p.request.windowMinutes*MINUTE;return [t-w,t+w]}
function activeInterval(p,start,end){return statusAt(p,start)==='active'&&statusAt(p,end)==='active'&&!p.transitions.some(x=>Date.parse(x.at)>start&&Date.parse(x.at)<end&&x.type==='pause')}
function eligibleInterval(p,o,start,end){const [open]=bounds(p,o);return start>=Math.max(open,Date.parse(p.createdAt))&&end>=start&&end<nextCutoff(p,o)&&activeInterval(p,start,end)&&(end<Date.parse(o.plannedUtc)||statusAt(p,Date.parse(o.plannedUtc))==='active')}
function nextCutoff(p,o){const i=p.occurrences.findIndex(x=>x.id===o.id),next=p.occurrences.slice(i+1).find(x=>x.plannedUtc);return next?bounds(p,next)[0]:bounds(p,o)[1]+DAY}
export function occurrenceView(p,o,refs,now){
 const t=nowMs(now),resolved=o.links.filter(l=>refs.some(r=>matchesAnchorReference(r,l.record))),unresolved=o.links.length-resolved.length;
 const base={...o,recordIds:o.links.map(l=>l.record.recordId),unresolvedLinks:unresolved,requiredAnchors:p.anchors.length,resolvedAnchors:resolved.length};
 if(!o.plannedUtc)return {...base,status:'unavailable'};
 const [open,close]=bounds(p,o),closed=t>close,scheduledState=statusAt(p,Date.parse(o.plannedUtc));
 if(o.skippedAt)return {...base,status:'skipped',windowClosed:closed};
 if(o.links.length){const complete=resolved.length===p.anchors.length&&unresolved===0;return {...base,status:complete?(o.links.some(l=>l.timing==='late')?'late':'completed'):'partial',windowClosed:closed}}
 if(scheduledState==='stopped'||p.transitions.some(x=>x.type==='stop'&&Date.parse(x.at)<=close&&Date.parse(x.at)<=t))return {...base,status:'stopped',windowClosed:closed};
 if(scheduledState==='paused'&&t>=open)return {...base,status:'paused',windowClosed:closed};
 if(t<open)return {...base,status:'planned',windowClosed:false};
 return {...base,status:closed?'missed':'due',windowClosed:closed};
}
export function reviewProgramme(p,refs,now){
 const counts=Object.fromEntries(['planned','unavailable','due','partial','completed','late','skipped','missed','paused','stopped'].map(s=>[s,0]));
 const occurrences=p.occurrences.map(o=>occurrenceView(p,o,refs,now));for(const o of occurrences)counts[o.status]++;
 return {id:p.id,version:p.version,request:p.request,createdAt:p.createdAt,status:p.status,anchors:p.anchors,occurrences,counts,nominalCount:p.occurrences.length,unresolvedLinks:occurrences.reduce((n,o)=>n+o.unresolvedLinks,0),causalClaim:false};
}
function validateAnchorAttachment(p,{occurrenceId,kind,recordId,now,confirmed},refs,allProgrammes){
 const t=nowMs(now),o=p.occurrences.find(x=>x.id===occurrenceId),record=refs.find(r=>r.kind===kind&&r.recordId===recordId);
 if(confirmed!==true||!o||!o.plannedUtc||o.skippedAt||!record)throw Error('Invalid or unavailable occurrence or record');
 if(o.links.some(l=>matchesAnchorReference(l.record,record)))return null; // retry of same explicit link
 if(t<latestTime(p)||p.status!=='active')throw Error('Programme not active or clock moved backwards');
 if(allProgrammes.some(q=>q.occurrences.some(s=>s.links.some(l=>refKey(l.record)===refKey(record)))))throw Error('Record already linked');
 const anchor=p.anchors.find(a=>a.id===record.variantId&&a.kind===record.kind&&a.version===record.version);
 if(!anchor||o.links.some(l=>l.record.variantId===record.variantId))throw Error('Anchor does not match or already attached');
 const started=Date.parse(record.startedAt),ended=Date.parse(record.recordedAt),[open,close]=bounds(p,o);
 if(!Number.isFinite(started)||!Number.isFinite(ended)||ended>t||!eligibleInterval(p,o,started,ended))throw Error('Record outside eligible programme interval');
 return {record:{...record},linkedAt:now,transitionCount:p.transitions.length,timing:started<=close&&ended<=close?'on-time':'late'};
}
export function attachAnchor(p,request,refs,allProgrammes=[p]){
 const link=validateAnchorAttachment(p,request,refs,allProgrammes);
 if(!link)return p;
 return {...p,occurrences:p.occurrences.map(x=>x.id===request.occurrenceId?{...x,links:[...x.links,link]}:x)};
}
export function attachmentCandidates(p,occurrenceId,refs,now,allProgrammes=[p]){
 nowMs(now);
 if(!p.occurrences.some(o=>o.id===occurrenceId))throw Error('Unknown occurrence');
 return refs.filter(r=>{
  try{return !!validateAnchorAttachment(p,{occurrenceId,kind:r.kind,recordId:r.recordId,now,confirmed:true},refs,allProgrammes)}catch{return false}
 });
}
export function snapshotGuidance(p,occurrenceId,refs,now,collectionAvailable=true){
 const t=nowMs(now),o=p.occurrences.find(x=>x.id===occurrenceId);
 if(!o)throw Error('Unknown occurrence');
 const view=occurrenceView(p,o,refs,now);
 let reason=null;
 if(!collectionAvailable)reason='Programme collection needs review';
 else if(p.status!=='active')reason='Programme is not active';
 else if(!o.plannedUtc)reason='This planned civil time is unavailable';
 else if(o.skippedAt)reason='Occurrence was skipped';
 else if(t<latestTime(p))reason='Clock is earlier than the latest programme event';
 else if(!eligibleInterval(p,o,t,t))reason='Current time is outside the eligible occurrence interval';
 return {id:p.id,occurrenceId,asOf:now,status:view.status,reason,anchors:p.anchors.map(a=>{
  const link=o.links.find(l=>l.record.variantId===a.id&&l.record.kind===a.kind&&l.record.version===a.version);
  const state=link?(refs.some(r=>matchesAnchorReference(r,link.record)&&Date.parse(r.recordedAt)<=t)?'linked':'source_unavailable'):'not_linked';
  const why=link?(state==='linked'?'Already linked':'Linked source unavailable; no implicit replacement'):reason;
  return {...a,state,canStart:!why,reason:why,potentiallyLate:!why&&t>bounds(p,o)[1]};
 })};
}
export function skipOccurrence(p,{occurrenceId,now,confirmed}){
 const t=nowMs(now),o=p.occurrences.find(x=>x.id===occurrenceId);
 if(confirmed!==true||p.status!=='active'||t<latestTime(p)||!o?.plannedUtc||o.skippedAt||o.links.length||statusAt(p,Date.parse(o.plannedUtc))!=='active'||t>bounds(p,o)[1])throw Error('Occurrence cannot be skipped');
 return {...p,occurrences:p.occurrences.map(x=>x.id===o.id?{...x,skippedAt:now,skipTransitionCount:p.transitions.length}:x)};
}
function validateProgramme(p,{frozen=false}={}){
 try{
 if(!p||p.version!==PROGRAMME_VERSION||typeof p.id!=='string'||!p.id||!iso(p.createdAt)||!Array.isArray(p.transitions)||!Array.isArray(p.occurrences))return false;
 const anchors=normalizeSchedule(p.request).protocolIds.map(id=>({...ANCHORS.find(a=>a.id===id)}));
 if(JSON.stringify(anchors)!==JSON.stringify(p.anchors))return false;
 const generated=frozen?null:createProgramme({id:p.id,createdAt:p.createdAt,request:p.request});
 if(frozen){
  frozenCalendar(p.request,p.occurrences);
  const first=p.occurrences.find(o=>o.plannedUtc);
  if(!first||Date.parse(first.plannedUtc)<Date.parse(p.createdAt))return false;
 }else if(generated.occurrences.length!==p.occurrences.length)return false;
 let status='active',last=Date.parse(p.createdAt);
 for(const x of p.transitions){if(!iso(x.at)||Date.parse(x.at)<last||status==='stopped'||!['pause','resume','stop'].includes(x.type)||(x.type==='pause'&&status!=='active')||(x.type==='resume'&&status!=='paused'))return false;last=Date.parse(x.at);status=x.type==='pause'?'paused':x.type==='resume'?'active':'stopped'}
 if(status!==p.status)return false;
 const seen=new Set();
 for(let i=0;i<p.occurrences.length;i++){
  const o=p.occurrences[i],g=generated?.occurrences[i];
  if(g)for(const key of ['id','plannedLocalTime','zone','resolution','plannedUtc'])if(o[key]!==g[key])return false;
  if(!Array.isArray(o.links)||o.skippedAt!==null&&!iso(o.skippedAt)||o.skippedAt&&o.links.length||!o.plannedUtc&&(o.links.length||o.skippedAt))return false;
  const historyPrefix=(count,at)=>{if(!Number.isInteger(count)||count<0||count>p.transitions.length)throw Error('Invalid transition prefix');if(count&&Date.parse(p.transitions[count-1].at)>Date.parse(at)||count<p.transitions.length&&Date.parse(p.transitions[count].at)<Date.parse(at))throw Error('Invalid event ordering');return {...p,transitions:p.transitions.slice(0,count)}};
  if(o.skippedAt){const past=historyPrefix(o.skipTransitionCount,o.skippedAt),t=Date.parse(o.skippedAt);if(t<Date.parse(p.createdAt)||t>bounds(p,o)[1]||statusAt(past,t)!=='active'||statusAt(past,Date.parse(o.plannedUtc))!=='active')return false}
  else if(o.skipTransitionCount!==null)return false;
  const variants=new Set();for(const l of o.links){const r=l.record;
   if(!r||typeof r.recordId!=='string'||!r.recordId||!iso(l.linkedAt)||!iso(r.startedAt)||!iso(r.recordedAt)||Date.parse(r.startedAt)<Date.parse(p.createdAt)||Date.parse(r.recordedAt)<Date.parse(r.startedAt)||Date.parse(l.linkedAt)<Date.parse(r.recordedAt)||!p.anchors.some(a=>a.id===r.variantId&&a.version===r.version&&a.kind===r.kind)||!['on-time','late'].includes(l.timing)||seen.has(refKey(r))||variants.has(r.variantId))return false;
   const [open,close]=bounds(p,o),start=Date.parse(r.startedAt),end=Date.parse(r.recordedAt);
   const past=historyPrefix(l.transitionCount,l.linkedAt);
   if(!eligibleInterval(past,o,start,end)||l.timing!==(start<=close&&end<=close?'on-time':'late')||statusAt(past,Date.parse(l.linkedAt))!=='active')return false;
   seen.add(refKey(r));variants.add(r.variantId);
  }
 }
 return true;
 }catch{return false}
}
export function isProgramme(p){return validateProgramme(p)}
function hasRuleDifference(p){
 return civilSlots(p.request).some(({date,time,zone},i)=>{
  const current=resolveCivil({date,time,zone}),stored=p.occurrences[i];
  return stored.resolution!==current.status||stored.plannedUtc!==(current.status==='unique'?current.candidates[0]:null);
 });
}
export function inspectProgrammeCollection(rows){
 if(!Array.isArray(rows))return {programmes:[],protectedProgrammes:[],timezoneReview:[],excludedCount:null};
 const ids=new Map(),refs=new Map();
 for(const p of rows)if(p&&typeof p.id==='string')ids.set(p.id,(ids.get(p.id)||0)+1);
 const candidates=[];
 for(const p of rows){
  if(ids.get(p?.id)!==1)continue;
  const valid=isProgramme(p);
  if(!valid&&(!validateProgramme(p,{frozen:true})||!hasRuleDifference(p)))continue;
  candidates.push({p,valid});
  for(const o of p.occurrences)for(const l of o.links)refs.set(refKey(l.record),(refs.get(refKey(l.record))||0)+1);
 }
 const programmes=[],protectedProgrammes=[],timezoneReview=[];
 for(const {p,valid} of candidates){
  if(!p.occurrences.every(o=>o.links.every(l=>refs.get(refKey(l.record))===1)))continue;
  if(valid)programmes.push(p);
  else {protectedProgrammes.push(p);timezoneReview.push({id:p.id,startDate:p.request.startDate,zone:p.request.zone,nominalCount:p.occurrences.length})}
 }
 return {programmes,protectedProgrammes,timezoneReview,excludedCount:rows.length-programmes.length-timezoneReview.length};
}
export function loadProgrammes(profile){return inspectProgrammeCollection(profile?.longitudinalProgrammes).programmes}
export function savedExposureSummary(profile){
 const rows=anchorRows(profile).filter(r=>ANCHORS.some(a=>a.id===r.variantId&&a.kind===r.kind&&a.version===r.version)).sort((a,b)=>a.startedAt.localeCompare(b.startedAt)||a.id.localeCompare(b.id));
 const entries=rows.map(r=>({kind:r.kind,recordId:r.id,variantId:r.variantId,version:r.version,startedAt:r.startedAt,recordedAt:r.recordedAt,administration:r.administration,temporalContext:temporalContextView(r),practiceTrials:r.trials.filter(t=>t.practice).length,scoredTrials:r.trials.filter(t=>!t.practice).length}));
 return {entries,scope:'saved_completed_anchor_records_only',completeExposureHistory:false,limitations:['Aborted, unsaved, preview and external exposures are not observed yet.','Known saved exposure is not a calibrated learning curve.','Administration and protocol strata must not be pooled.']};
}
