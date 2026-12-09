import {captureTemporalContext,temporalContextView} from '../domain/task-temporal-context.js';
import {makeAnchorStart,appendAnchorStart} from '../domain/anchor-start-exposure.js';
import {RESPONSE_VERSION,RESPONSE_PROTOCOLS,responseDefinition,createResponsePlan,classifyResponse,summarizeResponse,validResponseAdministration,isResponseRecord,loadResponseRecords} from '../domain/response-speed.js';
import {validatePreTaskLink} from '../domain/pre-task-context.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},obj={type:'object'},confirm={const:true},num={type:'number'};
const contract=(id,label,properties={},kind='command',required=Object.keys(properties))=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required},output:{type:'object',description:'Response task definition, state or saved summary'},interaction:{sideEffects:kind==='command',requiresConfirmation:Object.values(properties).some(p=>p.const===true)},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','session_not_found','storage_failed']});
export const RESPONSE_OPERATIONS=Object.freeze([
 contract('response.catalog','Describe response latency protocols',{},'query'),
 contract('response.history','Read saved response task summaries',{},'query'),
 contract('response.start','Start response task',{variantId:str,administration:obj,confirmed:confirm,preTaskLink:obj,recordExposure:confirm,temporalContext:obj},'command',['variantId','administration','confirmed']),
 contract('response.reveal','Reveal current target',{sessionId:str,token:str}),
 contract('response.submit','Record renderer response',{sessionId:str,token:str,response:{type:['string','null']},latencyMs:{type:['number','null']}}),
 contract('response.next','Prepare next trial',{sessionId:str,token:str}),
 contract('response.finish','Save response task',{sessionId:str,consent:confirm}),
 contract('response.cancel','Discard response task',{sessionId:str,confirmed:confirm}),
 contract('response.delete','Delete saved response task',{id:str,confirmed:confirm})
]);
export function createResponseController({random=Math.random,newId=newAssessmentId}={}){
 let s=null;
 const view=()=>{const t=s.plan[s.index];return {id:s.id,token:s.id+':'+s.index+':'+s.phase,phase:s.phase,index:s.index+1,total:s.plan.length,practice:t.practice,...(s.phase==='waiting'?{delayMs:t.delayMs}:{}),...(s.phase==='stimulus'?{target:t.target}:{}),...(s.phase==='feedback'&&t.practice?{practiceOutcome:s.trials.at(-1).outcome}:{}),...(s.phase==='complete'?{summary:summarizeResponse(s.trials)}:{})}};
 function execute({state,capabilityId,input,clock,commit}){
  validateContractInput(RESPONSE_OPERATIONS.find(c=>c.id===capabilityId),input);
  if(!state?.profileId)throw Error('No active profile');
  if(s&&s.profileId!==state.profileId)s=null;
  const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'responseRecords')?state.rawProfile.responseRecords:state.responseRecords??[];
  const records=loadResponseRecords({responseRecords:raw});
  if(capabilityId==='response.catalog')return responseDefinition();
  if(capabilityId==='response.history')return {records:records.map(r=>({id:r.id,variantId:r.variantId,version:r.version,recordedAt:r.recordedAt,administration:r.administration,temporalContext:temporalContextView(r),summary:summarizeResponse(r.trials)})).reverse()};
  if(capabilityId==='response.delete'){if(!records.some(r=>r.id===input.id)||!Array.isArray(raw)||raw.length!==records.length)throw Error('Record unavailable or storage contains excluded records; export raw data first');commit(state.profileId,{responseRecords:raw.filter(r=>r.id!==input.id)});return {id:input.id}}
  if(capabilityId==='response.start'){
   if(s)throw Error('Complete or discard current task');
   if(!validResponseAdministration(input.administration))throw Error('Invalid administration');
   const startedAt=clock(),link=Object.hasOwn(input,'preTaskLink')?validatePreTaskLink(state,input.preTaskLink,startedAt):null;
   const temporalContext=Object.hasOwn(input,'temporalContext')?captureTemporalContext(input.temporalContext,startedAt):null;
   const candidate={id:newId(),profileId:state.profileId,variantId:input.variantId,administration:{...input.administration},startedAt,...(temporalContext?{temporalContext}:{}),...(link?{preTaskLink:link}:{}),plan:createResponsePlan(input.variantId,random),index:0,phase:'waiting',trials:[]};
   if(input.recordExposure===true){
    if(!Array.isArray(raw)||raw.some(r=>r?.id===candidate.id))throw Error('Invalid storage or duplicate response identity');
    const marker=makeAnchorStart({...candidate,kind:'response',version:RESPONSE_VERSION});
    commit(state.profileId,{anchorExposureStarts:appendAnchorStart(state,marker)});
   }
   s=candidate;return view();
  }
  if(!s||s.id!==input.sessionId)throw Error('Response session unavailable');
  if(Object.hasOwn(input,'token')&&input.token!==view().token)throw Error('Stale trial action');
  const t=s.plan[s.index],p=RESPONSE_PROTOCOLS.find(p=>p.id===s.variantId);
  switch(capabilityId){
   case 'response.reveal':if(s.phase!=='waiting')throw Error('Not waiting');s.phase='stimulus';return view();
   case 'response.submit':{
    if(input.response!==null&&!p.targets.includes(input.response))throw Error('Invalid target response');
    const outcome=classifyResponse({...t,phase:s.phase,response:input.response,latencyMs:input.latencyMs});
    s.trials.push({...t,phase:s.phase,response:input.response,latencyMs:input.latencyMs,outcome});
    s.phase=s.index===s.plan.length-1?'complete':'feedback';return view()
   }
   case 'response.next':if(s.phase!=='feedback')throw Error('Not ready for next trial');s.index++;s.phase='waiting';return view();
   case 'response.cancel':s=null;return {cancelled:true};
   case 'response.finish':{
    if(s.phase!=='complete')throw Error('Complete the task first');
    const record={id:s.id,variantId:s.variantId,version:RESPONSE_VERSION,administration:s.administration,startedAt:s.startedAt,recordedAt:clock(),...(s.temporalContext?{temporalContext:s.temporalContext}:{}),...(s.preTaskLink?{preTaskLink:s.preTaskLink}:{}),trials:s.trials,consent:true};
    if(!Array.isArray(raw)||raw.some(r=>r?.id===record.id)||!isResponseRecord(record))throw Error('Invalid record or storage');
    commit(state.profileId,{responseRecords:[...raw,record]});s=null;return {id:record.id,summary:summarizeResponse(record.trials)}
   }
   default:throw Error('Unknown response operation');
  }
 }
 return {execute,hasSession:()=>!!s,invalidate:()=>{s=null}}
}
