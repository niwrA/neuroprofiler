import {captureTemporalContext,temporalContextView} from '../domain/task-temporal-context.js';
import {makeAnchorStart,appendAnchorStart} from '../domain/anchor-start-exposure.js';
/** Independent task administration; stimuli are disclosed one at a time.
 * Client acknowledgments describe delivery, not verified perception.
 */
import {recallCatalog,RECALL_VARIANTS,RECALL_VERSION,DIGITS,EFFORT_OPTIONS,generateRecallSequences,scoreRecallTrial,summarizeRecall,isRecallRecord,loadRecallRecords} from '../domain/sequence-recall.js';
import {validateContractInput} from './record-commands.js';
import {validatePreTaskLink} from '../domain/pre-task-context.js';
const str={type:'string'},obj={type:'object'},confirm={const:true};
const contract=(id,label,properties={},kind='command',required=Object.keys(properties))=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required},output:{type:'object',description:'Recall protocol, administration state, or saved result'},interaction:{sideEffects:kind==='command',requiresConfirmation:Object.values(properties).some(p=>p.const===true)},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','session_not_found','scope_changed','storage_failed']});
export const RECALL_OPERATIONS=Object.freeze([
 contract('recall.catalog','Describe exploratory recall protocols',{},'query'),
 contract('recall.current','Read current recall session',{},'query'),
 contract('recall.history','Read saved recall summaries',{},'query'),
 contract('recall.start','Start voluntary recall pilot',{variantId:str,administration:obj,confirmed:confirm,preTaskLink:obj,recordExposure:confirm,temporalContext:obj},'command',['variantId','administration','confirmed']),
 contract('recall.advance','Acknowledge current digit presentation',{sessionId:str,token:str}),
 contract('recall.submit','Submit recalled sequence',{sessionId:str,token:str,response:{type:'array'}}),
 contract('recall.next','Start next recall trial',{sessionId:str,token:str}),
 contract('recall.finish','Save completed recall pilot',{sessionId:str,effort:str,consent:confirm}),
 contract('recall.cancel','Discard unsaved recall pilot',{sessionId:str,confirmed:confirm}),
 contract('recall.delete','Delete saved recall pilot',{id:str,confirmed:confirm}),
]);
const clone=x=>JSON.parse(JSON.stringify(x));
export function createRecallController({random=Math.random,newId=()=>globalThis.crypto?.randomUUID?.()||'recall-'+Date.now()+'-'+Math.random().toString(36).slice(2)}={}){
 let session=null;
 function view(){
  if(!session)return null;
  const s=session,sequence=s.sequences[s.trial],variant=RECALL_VARIANTS.find(v=>v.id===s.variantId);
  return clone({id:s.id,variantId:s.variantId,modality:variant.modality,responseOrder:variant.responseOrder,instrumentId:variant.instrumentId,phase:s.phase,token:s.id+':'+s.trial+':'+s.index+':'+s.phase,trial:s.trial+1,totalTrials:s.sequences.length,practice:s.trial===0,length:sequence.length,position:s.index+1,...(s.phase==='present'?{digit:sequence[s.index]}:{}),...(s.phase==='feedback'&&s.trial===0?{practiceResult:s.trials[0].exact?'Exact match':'Different sequence'}:{}),...(s.phase==='complete'?{summary:summarizeRecall(s.trials)}:{})});
 }
 function execute({state,capabilityId,input,commit,clock}){
  const c=RECALL_OPERATIONS.find(c=>c.id===capabilityId);validateContractInput(c,input);
  if(!state?.profileId)throw Error('No active profile');
  if(session&&session.profileId!==state.profileId)session=null;
  const source=state.rawProfile&&Object.hasOwn(state.rawProfile,'recallRecords')
   ?state.rawProfile.recallRecords:state.recallRecords??[];
  const records=loadRecallRecords({recallRecords:source});
  function rawRecords(){
   if(!Array.isArray(source))throw Error('Recall storage is not a list. Export your raw records before resolving the storage issue.');
   return source;
  }
  if(capabilityId==='recall.catalog')return recallCatalog();
  if(capabilityId==='recall.current')return {session:view()};
  if(capabilityId==='recall.history')return {records:records.map(r=>({id:r.id,variantId:r.variantId,instrumentId:r.instrumentId,responseOrder:RECALL_VARIANTS.find(v=>v.id===r.variantId).responseOrder,version:r.version,recordedAt:r.recordedAt,effort:r.effort,administration:r.administration,temporalContext:temporalContextView(r),summary:summarizeRecall(r.trials)})).reverse()};
  if(capabilityId==='recall.delete'){
   if(!records.some(r=>r.id===input.id))throw Error('Record not found');
   const raw=rawRecords();
   if(raw.length!==records.length)throw Error('Recall storage contains excluded or duplicate records. Export the raw records before resolving the storage issue.');
   commit(state.profileId,{recallRecords:raw.filter(r=>r.id!==input.id)});return {id:input.id};
  }
  if(capabilityId==='recall.start'){
   if(session)throw Error('Complete or discard the current pilot first');
   const variant=RECALL_VARIANTS.find(v=>v.id===input.variantId);
   if(!variant)throw RangeError('Unknown protocol variant');
   const a=input.administration;
   if(Object.keys(a).some(k=>!['renderer','responseMethod','voice','language'].includes(k))||typeof a.renderer!=='string'||!a.renderer||a.renderer.length>100||!['keyboard','touch','mouse','mixed','other','not_reported'].includes(a.responseMethod))throw TypeError('Invalid administration');
   if(variant.modality==='auditory'&&(typeof a.voice!=='string'||!a.voice||a.voice.length>250||typeof a.language!=='string'||!a.language||a.language.length>40))throw TypeError('Choose an available speech voice');
   if(variant.modality==='visual'&&('voice' in a||'language' in a))throw TypeError('Visual protocol does not accept a speech voice');
   const startedAt=clock(),preTaskLink=Object.hasOwn(input,'preTaskLink')?validatePreTaskLink(state,input.preTaskLink,startedAt):null;
   const temporalContext=Object.hasOwn(input,'temporalContext')?captureTemporalContext(input.temporalContext,startedAt):null;
   const candidate={id:newId(),profileId:state.profileId,variantId:variant.id,administration:clone(a),startedAt,...(temporalContext?{temporalContext}:{}),...(preTaskLink?{preTaskLink}:{}),sequences:generateRecallSequences(random),trial:0,index:0,phase:'present',trials:[]};
   if(input.recordExposure===true){
    if(rawRecords().some(r=>r?.id===candidate.id))throw Error('Duplicate recall identity');
    const marker=makeAnchorStart({...candidate,kind:'recall',version:RECALL_VERSION});
    commit(state.profileId,{anchorExposureStarts:appendAnchorStart(state,marker)});
   }
   session=candidate;return view();
  }
  if(!session||session.id!==input.sessionId)throw Error('Recall session not found');
  const s=session,sequence=s.sequences[s.trial];
  if('token' in input&&input.token!==view().token)throw Error('Stale trial action');
  switch(capabilityId){
   case 'recall.advance':
    if(s.phase!=='present')throw Error('No digit to acknowledge');
    if(s.index+1<sequence.length)s.index++;else s.phase='respond';
    return view();
   case 'recall.submit':{
    if(s.phase!=='respond')throw Error('Not ready for response');
    const score=scoreRecallTrial(sequence,input.response,RECALL_VARIANTS.find(v=>v.id===s.variantId).responseOrder);
    s.trials.push({practice:s.trial===0,sequence:[...sequence],response:[...input.response],...score});
    s.phase=s.trial===s.sequences.length-1?'complete':'feedback';return view();
   }
   case 'recall.next':
    if(s.phase!=='feedback')throw Error('Finish this trial first');
    s.trial++;s.index=0;s.phase='present';return view();
   case 'recall.cancel':session=null;return {cancelled:true};
   case 'recall.finish':{
    if(s.phase!=='complete'||!EFFORT_OPTIONS.includes(input.effort))throw Error('Complete the task and choose a valid effort response');
    const record={id:s.id,instrumentId:RECALL_VARIANTS.find(v=>v.id===s.variantId).instrumentId,version:RECALL_VERSION,variantId:s.variantId,administration:s.administration,startedAt:s.startedAt,recordedAt:clock(),...(s.temporalContext?{temporalContext:s.temporalContext}:{}),...(s.preTaskLink?{preTaskLink:s.preTaskLink}:{}),trials:s.trials,effort:input.effort,consent:true};
    const raw=rawRecords();
    if(!isRecallRecord(record)||raw.some(r=>r?.id===record.id))throw Error('Invalid or duplicate recall record');
    commit(state.profileId,{recallRecords:[...raw,record]});
    session=null;return {id:record.id,summary:summarizeRecall(record.trials)};
   }
   default:throw RangeError('Unknown recall operation');
  }
 }
 return {execute,invalidate:()=>{session=null},hasSession:()=>Boolean(session)};
}
