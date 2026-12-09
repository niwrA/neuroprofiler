import {PATTERN_VERSION,PATTERN_PROTOCOL,EFFORT,RULES,patternDefinition,createPatternPlan,validPatternAdministration,validPatternChoice,validPatternElapsed,summarizePattern,isPatternRecord,loadPatternRecords} from '../domain/pattern-recognition.js';
import {validatePreTaskLink} from '../domain/pre-task-context.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},obj={type:'object'},confirm={const:true};
const contract=(id,label,properties={},kind='command',required=Object.keys(properties))=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required},output:{type:'object',description:'Pattern task state or saved summary'},interaction:{sideEffects:kind==='command',requiresConfirmation:Object.values(properties).some(p=>p.const===true)},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','session_not_found','storage_failed']});
export const PATTERN_OPERATIONS=[
 contract('pattern.catalog','Describe pattern recognition protocol',{},'query'),
 contract('pattern.history','Read saved pattern task summaries',{},'query'),
 contract('pattern.start','Start voluntary pattern task',{administration:obj,confirmed:confirm,preTaskLink:obj},'command',['administration','confirmed']),
 contract('pattern.answer','Record current pattern response',{sessionId:str,token:str,response:str,elapsedMs:{type:'number'}}),
 contract('pattern.next','Continue to instructed application or next block',{sessionId:str,token:str}),
 contract('pattern.finish','Save pattern result',{sessionId:str,effort:str,consent:confirm}),
 contract('pattern.cancel','Discard unsaved pattern task',{sessionId:str,confirmed:confirm}),
 contract('pattern.delete','Delete saved pattern result',{id:str,confirmed:confirm})
];
export function createPatternController({random=Math.random,newId=newAssessmentId}={}){
 let s=null;
 function view(){
  const b=s.plan[s.block],rule=RULES.find(r=>r.id===b.ruleId);
  return {id:s.id,token:s.id+':'+s.block+':'+s.item+':'+s.phase,phase:s.phase,block:s.block+1,totalBlocks:s.plan.length,item:s.item+1,totalItems:b.items.length,...(s.phase==='identify'?{examples:b.examples}:{}),...(['instruction','apply'].includes(s.phase)?{rule}:{}),...(s.phase==='apply'?{pair:b.items[s.item]}:{}),...(s.phase==='complete'?{summary:summarizePattern(s.blocks)}:{})};
 }
 function execute({state,capabilityId,input,clock,commit}){
  validateContractInput(PATTERN_OPERATIONS.find(c=>c.id===capabilityId),input);
  if(!state?.profileId)throw Error('No active profile');
  if(s&&s.profileId!==state.profileId)s=null;
  const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'patternRecords')?state.rawProfile.patternRecords:state.patternRecords??[];
  const records=loadPatternRecords({patternRecords:raw});
  if(capabilityId==='pattern.catalog')return patternDefinition();
  if(capabilityId==='pattern.history')return {records:records.map(r=>({id:r.id,version:r.version,variantId:r.variantId,recordedAt:r.recordedAt,administration:r.administration,effort:r.effort,summary:summarizePattern(r.blocks)})).reverse()};
  if(capabilityId==='pattern.delete'){if(!records.some(r=>r.id===input.id)||!Array.isArray(raw)||raw.length!==records.length)throw Error('Record unavailable or storage contains excluded records; export raw data first');commit(state.profileId,{patternRecords:raw.filter(r=>r.id!==input.id)});return {id:input.id}}
  if(capabilityId==='pattern.start'){
   if(s)throw Error('Complete or discard current task');
   if(!validPatternAdministration(input.administration))throw Error('Invalid administration');
   const startedAt=clock(),link=Object.hasOwn(input,'preTaskLink')?validatePreTaskLink(state,input.preTaskLink,startedAt):null;
   s={id:newId(),profileId:state.profileId,administration:{...input.administration},startedAt,...(link?{preTaskLink:link}:{}),plan:createPatternPlan(random),block:0,item:0,phase:'identify',blocks:[]};return view();
  }
  if(!s||s.id!==input.sessionId)throw Error('Pattern session unavailable');
  if(Object.hasOwn(input,'token')&&input.token!==view().token)throw Error('Stale task action');
  const b=s.plan[s.block];
  switch(capabilityId){
   case 'pattern.answer':{
    if(!validPatternChoice(input.response,s.phase)||!validPatternElapsed(input.elapsedMs))throw Error('Invalid response or elapsed duration');
    const response={response:input.response,elapsedMs:input.elapsedMs};
    if(s.phase==='identify'){s.blocks.push({ruleId:b.ruleId,examples:b.examples,identification:response,application:[]});s.phase='instruction'}
    else if(s.phase==='apply'){s.blocks[s.block].application.push({pair:b.items[s.item],...response});if(s.item+1<b.items.length)s.item++;else s.phase=s.block+1===s.plan.length?'complete':'between'}
    return view()
   }
   case 'pattern.next':
    if(s.phase==='instruction')s.phase='apply';else if(s.phase==='between'){s.block++;s.item=0;s.phase='identify'}else throw Error('Not ready to continue');return view();
   case 'pattern.cancel':s=null;return {cancelled:true};
   case 'pattern.finish':{
    if(s.phase!=='complete'||!EFFORT.includes(input.effort))throw Error('Complete the task and choose a valid effort response');
    const record={id:s.id,variantId:PATTERN_PROTOCOL.id,version:PATTERN_VERSION,administration:s.administration,startedAt:s.startedAt,recordedAt:clock(),...(s.preTaskLink?{preTaskLink:s.preTaskLink}:{}),blocks:s.blocks,effort:input.effort,consent:true};
    if(!Array.isArray(raw)||raw.some(r=>r?.id===record.id)||!isPatternRecord(record))throw Error('Invalid record or storage');
    commit(state.profileId,{patternRecords:[...raw,record]});s=null;return {id:record.id,summary:summarizePattern(record.blocks)}
   }
   default:throw Error('Unknown pattern operation');
  }
 }
 return {execute,hasSession:()=>!!s,invalidate:()=>{s=null}}
}
