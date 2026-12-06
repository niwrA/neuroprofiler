/** Volatile, scoped assessment administration. No renderer-specific state. */
import {describeAssessment,executeRecordCommand,validateContractInput} from './record-commands.js';
import {validateAssessmentAnswer} from './assessment-instruments.js';
const str={type:'string'},num={type:'number'},obj={type:'object'},confirm={const:true};
const contract=(id,label,properties,required=Object.keys(properties),kind='command')=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required},output:{type:'object',description:'Session state or completion receipt'},interaction:{sideEffects:kind==='command',requiresConfirmation:required.includes('consent')||required.includes('confirmed')},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},lifecycle:{persistence:id==='assessment.finish'?'local_profile':'volatile',asynchronous:false,idempotencySupported:false},errors:['invalid_input','session_not_found','scope_changed','storage_failed']});
export const SESSION_OPERATIONS=Object.freeze([
 contract('assessment.start','Start an exploratory questionnaire',{contextId:str}),
 contract('assessment.current','Read current assessment session',{},[],'query'),
 contract('assessment.answer','Answer current item',{sessionId:str,itemId:str,value:num}),
 contract('assessment.previous','Return to previous item',{sessionId:str}),
 contract('assessment.cancel','Discard unsaved session',{sessionId:str,confirmed:confirm}),
 contract('assessment.finish','Save completed session',{sessionId:str,conditions:obj,consent:confirm},['sessionId','consent']),
]);
const clone=x=>JSON.parse(JSON.stringify(x));
export function createAssessmentSessionController({newId=()=>globalThis.crypto?.randomUUID?.()||'assessment-'+Date.now()+'-'+Math.random().toString(36).slice(2)}={}){
 let session=null;
 const view=()=>session?clone({id:session.id,contextId:session.instrument.contextId,instrument:session.instrument,index:session.index,item:session.instrument.items[session.index],currentAnswer:session.answers[session.instrument.items[session.index].id]??null,answeredCount:Object.keys(session.answers).length,status:session.status}):null;
 function execute({state,capabilityId,input,commit,clock}){
  const contract=SESSION_OPERATIONS.find(c=>c.id===capabilityId);validateContractInput(contract,input);
  if(!state?.profileId)throw Error('No active profile');
  if(session&&session.profileId!==state.profileId)session=null;
  if(capabilityId==='assessment.current')return {session:view()};
  if(capabilityId==='assessment.start'){
   if(session)throw Error('Finish or discard the current session first');
   const instrument=describeAssessment(state,{contextId:input.contextId});
   session={id:newId(),profileId:state.profileId,instrument:clone(instrument),index:0,answers:{},status:'in_progress'};
   return view();
  }
  if(!session||session.id!==input.sessionId)throw Error('Assessment session not found');
  switch(capabilityId){
   case 'assessment.answer':{
    const item=session.instrument.items[session.index];
    if(item.id!==input.itemId)throw Error('Stale or unexpected item');
    session.answers[item.id]=validateAssessmentAnswer(session.instrument,item.id,input.value);
    if(session.index<session.instrument.items.length-1){session.index++;session.status='in_progress'}
    else session.status=session.instrument.items.every(i=>Object.hasOwn(session.answers,i.id))?'ready':'in_progress';
    return view();
   }
   case 'assessment.previous':session.index=Math.max(0,session.index-1);session.status='in_progress';return view();
   case 'assessment.cancel':session=null;return {cancelled:true};
   case 'assessment.finish':{
    if(session.status!=='ready')throw Error('Complete every item before saving');
    const current=describeAssessment(state,{contextId:session.instrument.contextId});
    if(JSON.stringify(current)!==JSON.stringify(session.instrument))throw Error('The instrument or context changed; start a new session');
    const receipt=executeRecordCommand({state,capabilityId:'assessment.complete',input:{contextId:session.instrument.contextId,answers:session.answers,...(input.conditions?{conditions:input.conditions}:{}),consent:input.consent},commit,clock});
    const result={...receipt,sessionId:session.id};session=null;return result;
   }
   default:throw RangeError('Unknown session operation');
  }
 }
 return {execute,invalidate:()=>{session=null},hasSession:profileId=>session?.profileId===profileId};
}
