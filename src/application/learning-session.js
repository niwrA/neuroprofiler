import {learningDefinition,createLearningSession,resumeLearningSession,learningView,advanceLearning,finishLearning,isLearningRecord,loadLearningRecords,summarizeLearning,MIN_DELAY_MS,validLearningAdministration} from '../domain/paired-associate-learning.js';
import {validatePreTaskLink,resolvePreTaskLink} from '../domain/pre-task-context.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},obj={type:'object'},confirm={const:true};
const contract=(id,label,properties={},kind='command',required=Object.keys(properties))=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required},output:{type:'object',description:'Scoped paired-associate learning state or summary'},interaction:{sideEffects:kind==='command',requiresConfirmation:Object.values(properties).some(p=>p.const===true)},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','session_not_found','storage_failed']});
export const LEARNING_OPERATIONS=[
 contract('learning.catalog','Describe paired-associate learning',{},'query'),
 contract('learning.history','Read saved acquisition and delayed performance',{},'query'),
 contract('learning.start','Start voluntary acquisition',{formId:str,administration:obj,confirmed:confirm,preTaskLink:obj},'command',['formId','administration','confirmed']),
 contract('learning.resume','Start first delayed exposure',{id:str,administration:obj,confirmed:confirm,preTaskLink:obj},'command',['id','administration','confirmed']),
 contract('learning.action','Advance or answer current learning item',{sessionId:str,event:obj}),
 contract('learning.finish','Save completed acquisition or delayed session',{sessionId:str,consent:confirm}),
 contract('learning.cancel','Discard current unsaved answers',{sessionId:str,confirmed:confirm}),
 contract('learning.delete','Delete a saved learning record',{id:str,confirmed:confirm})
];
export function createLearningController({random=Math.random,newId=newAssessmentId}={}){
 let active=null;
 function execute({state,capabilityId,input,clock,commit}){
  const c=LEARNING_OPERATIONS.find(c=>c.id===capabilityId);if(!c)throw Error('Unknown learning capability');
  validateContractInput(c,input);
  if(!state?.profileId)throw Error('No active profile');
  if(active&&active.profileId!==state.profileId)active=null;
  const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'learningRecords')?state.rawProfile.learningRecords:state.learningRecords??[];
  const records=loadLearningRecords({learningRecords:raw});
  const time=()=>{const t=clock();if(!Number.isFinite(Date.parse(t)))throw Error('Invalid clock');return t};
  const write=next=>{if(!Array.isArray(raw)||raw.length!==records.length)throw Error('Learning storage has excluded records; export raw data before resolving');commit(state.profileId,{learningRecords:next})};
  const link=at=>Object.hasOwn(input,'preTaskLink')?validatePreTaskLink(state,input.preTaskLink,at):undefined;
  const status=(r,at)=>r.delayed?'complete':Object.hasOwn(r,'delayedExposureAt')?'exposed_incomplete':Date.parse(at)-Date.parse(r.acquiredAt)>=MIN_DELAY_MS?'available':'waiting';
  const summary=(r,at)=>({id:r.id,formId:r.plan.formId,startedAt:r.startedAt,acquiredAt:r.acquiredAt,availableAt:new Date(Date.parse(r.acquiredAt)+MIN_DELAY_MS).toISOString(),status:status(r,at),administration:r.administration,acquisitionPreTask:resolvePreTaskLink(state,r.acquisitionPreTaskLink,r.startedAt),delayedPreTask:r.delayed?resolvePreTaskLink(state,r.delayed.preTaskLink,r.delayed.startedAt):null,summary:summarizeLearning(r)});
  if(capabilityId==='learning.catalog')return learningDefinition();
  if(capabilityId==='learning.history'){const at=time();return {records:records.map(r=>summary(r,at)).reverse()}}
  if(capabilityId==='learning.delete'){
   if(active?.session.id===input.id)throw Error('Discard active session before deletion');
   if(!records.some(r=>r.id===input.id))throw Error('Unknown learning record');
   write(raw.filter(r=>r.id!==input.id));return {id:input.id}
  }
  if(capabilityId==='learning.start'||capabilityId==='learning.resume'){
   if(active)throw Error('Finish or discard current learning session');
   if(!Array.isArray(raw)||raw.length!==records.length)throw Error('Resolve excluded learning records first');
   if(!validLearningAdministration(input.administration))throw Error('Invalid administration');
   const at=time(),preTaskLink=link(at);
   if(capabilityId==='learning.start'){
    const id=newId();if(raw.some(r=>r.id===id))throw Error('Duplicate learning id');
    active={profileId:state.profileId,session:createLearningSession({id,formId:input.formId,startedAt:at,random,administration:input.administration,preTaskLink})};
   }else{
    const r=records.find(r=>r.id===input.id);if(!r)throw Error('Unknown learning record');
    const session=resumeLearningSession(r,at,{administration:input.administration,preTaskLink});
    // A durable conservative exposure marker is committed BEFORE revealing the first cue.
    // Reload/cancel cannot replay this material as an unseen first delayed attempt.
    const marked={...r,delayedExposureAt:at};if(!isLearningRecord(marked))throw Error('Invalid exposure');
    write(raw.map(x=>x.id===r.id?marked:x));active={profileId:state.profileId,session};
   }
   return learningView(active.session);
  }
  if(!active||active.session.id!==input.sessionId)throw Error('Learning session unavailable');
  const s=active.session;
  if(capabilityId==='learning.action'){
   const e=input.event;
   if(Object.keys(e).some(k=>!['type','token','response'].includes(k))||!['next','answer'].includes(e.type)||typeof e.token!=='string'||(e.type==='answer'?!Object.hasOwn(e,'response'):Object.hasOwn(e,'response')))throw Error('Invalid learning action');
   const next=advanceLearning(s,e);if(next.phase==='acquired')next.acquiredAt=time();active.session=next;return learningView(next)
  }
  if(capabilityId==='learning.cancel'){active=null;return {cancelled:true}}
  if(capabilityId==='learning.finish'){
   const at=time(),record=finishLearning(s,{recordedAt:at,consent:input.consent});
   if(s.phase==='acquired'){
    if(raw.some(r=>r?.id===s.id))throw Error('Duplicate learning record');
    write([...raw,record]);
   }else{
    const old=records.find(r=>r.id===s.id);
    if(!old||old.delayed!==null||old.delayedExposureAt!==s.delayedStartedAt)throw Error('Delayed exposure no longer available');
    write(raw.map(r=>r.id===s.id?record:r));
   }
   active=null;return summary(record,at);
  }
  throw Error('Unknown learning operation');
 }
 return {execute,hasSession:()=>!!active,invalidate:()=>{active=null}};
}
