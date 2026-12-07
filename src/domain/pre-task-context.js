/** Explicit, optional references to existing pre-task observations.
 * No duplication of physiological data, inferred context or interpolation. */
import {isValidMoment} from './individual-dynamics.js';
import {isPhysiologyRecord} from './physiological-regulation.js';
export const LINK_VERSION='pre-task-link.1';
export const MAX_PRETASK_MINUTES=60;
const id=v=>typeof v==='string'&&v.trim().length>0;
export function isPreTaskLink(v){
 return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===3&&v.version===LINK_VERSION&&
  (v.momentId===null||id(v.momentId))&&(v.physiologyId===null||id(v.physiologyId))&&!!(v.momentId||v.physiologyId);
}
const age=(r,at)=>(Date.parse(at)-Date.parse(r.recordedAt))/60000;
function source(state,rawKey,viewKey){
 const value=state.rawProfile&&Object.hasOwn(state.rawProfile,rawKey)?state.rawProfile[rawKey]:state[viewKey];
 return Array.isArray(value)?value:[];
}
function uniqueValid(rows,valid){
 const counts=new Map();
 for(const r of rows)if(id(r?.id))counts.set(r.id,(counts.get(r.id)||0)+1);
 return rows.filter(r=>valid(r)&&counts.get(r.id)===1);
}
function available(state,at){
 return {
 moments:uniqueValid(source(state,'dynamicMoments','moments'),isValidMoment).filter(r=>age(r,at)>=0&&age(r,at)<=MAX_PRETASK_MINUTES),
 physiology:uniqueValid(source(state,'physiologyRecords','physiologyRecords'),isPhysiologyRecord).filter(r=>age(r,at)>=0&&age(r,at)<=MAX_PRETASK_MINUTES)
 };
}
const momentView=r=>({id:r.id,recordedAt:r.recordedAt,contextId:r.contextId,instrumentVersion:r.instrumentVersion,activity:r.activity,responses:r.responses.map(a=>({fieldId:a.fieldId,responseId:a.responseId,kind:a.kind}))});
const physiologyView=r=>({id:r.id,recordedAt:r.recordedAt,contextId:r.contextId,version:r.version,reports:{...r.reports},timing:{...r.timing},glucose:r.glucose?{value:r.glucose.value,unit:r.glucose.unit,source:r.glucose.source,measuredAt:r.glucose.measuredAt}:null});
export function preTaskOptions(state,at){
 const a=available(state,at),view=(r,fn)=>({...fn(r),minutesBefore:age(r,at)});
 return {version:LINK_VERSION,windowMinutes:MAX_PRETASK_MINUTES,asOf:at,moments:a.moments.map(r=>view(r,momentView)),physiology:a.physiology.map(r=>view(r,physiologyView)),status:'available_to_link_not_automatically_linked'};
}
export function resolvePreTaskLink(state,link,startedAt){
 if(!link)return {status:'not_linked',moment:null,physiology:null};
 if(!isPreTaskLink(link))throw Error('Invalid pre-task link');
 const a=available(state,startedAt);
 const m=a.moments.find(r=>r.id===link.momentId),p=a.physiology.find(r=>r.id===link.physiologyId);
 const missing=!!((link.momentId&&!m)||(link.physiologyId&&!p));
 const conflict=!!(m&&p&&m.contextId!==p.contextId);
 return {status:conflict?'different_reported_settings':missing?'linked_source_unavailable':'explicit_pre_task_link',moment:m?{...momentView(m),minutesBefore:age(m,startedAt)}:null,physiology:p?{...physiologyView(p),minutesBefore:age(p,startedAt)}:null};
}
export function validatePreTaskLink(state,link,startedAt){
 if(!isPreTaskLink(link)||resolvePreTaskLink(state,link,startedAt).status!=='explicit_pre_task_link')throw Error('Choose available, unique observations from the preceding hour in the same reported setting, or omit the link');
 return {version:LINK_VERSION,momentId:link.momentId,physiologyId:link.physiologyId};
}
