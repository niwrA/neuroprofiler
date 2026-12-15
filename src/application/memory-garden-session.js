/** Local, profile-scoped, explicitly saved exploratory game rounds. No clinical estimates. */
import {generateMemory,replayMemoryChallenge,scoreMemory,reviewEvidence} from './assessment-games.js';
import {validateContractInput} from './record-commands.js';
import {captureTemporalContext,isTemporalContext,temporalContextView} from '../domain/task-temporal-context.js';
import {validatePreTaskLink,isPreTaskLink,resolvePreTaskLink} from '../domain/pre-task-context.js';
const str={type:'string'},obj={type:'object'},confirm={const:true},num={type:'number'};
const op=(id,label,properties={},kind='command',required=Object.keys(properties))=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',properties,required,additionalProperties:false},output:{type:'object',description:'Local round state, saved record or descriptive history'},interaction:{sideEffects:kind==='command',requiresConfirmation:Object.values(properties).some(p=>p.const===true)},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','session_not_found','scope_changed','storage_failed']});
export const MEMORY_SESSION_OPERATIONS=Object.freeze([
 op('memory-garden.start','Start a voluntary game round',{request:obj,mode:str,inputMethod:str,confirmed:confirm,temporalContext:obj,preTaskLink:obj},'command',['request','mode','inputMethod','confirmed']),
 op('memory-garden.presented','Acknowledge browser presentation interval',{sessionId:str,elapsedMs:num}),
 op('memory-garden.submit','Submit recalled positions',{sessionId:str,selectedCells:{type:'array'}}),
 op('memory-garden.save','Save completed exploratory round',{sessionId:str,consent:confirm}),
 op('memory-garden.cancel','Discard unsaved round',{sessionId:str,confirmed:confirm}),
 op('memory-garden.history','Review saved exploratory rounds',{},'query'),
 op('memory-garden.delete','Delete a saved round',{id:str,confirmed:confirm}),
]);
const clone=structuredClone;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const iso=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;
const methods=['keyboard','touch','mouse','mixed','not_reported'];
const maxInterval=60000;
const elapsedValid=t=>typeof t==='number'&&Number.isFinite(t)&&t>=0&&t<=maxInterval;
const timingEligible=(elapsed,planned)=>elapsedValid(elapsed)&&Math.abs(elapsed-planned)<=1000;
const conditionKey=c=>[c.generatorRevision,c.gridSize,c.objectCount,c.exposureMs].join(':');
function validHistory(h){return exact(h,['savedBeforeStart','sameConditionsBeforeStart'])&&Number.isSafeInteger(h.savedBeforeStart)&&h.savedBeforeStart>=0&&Number.isSafeInteger(h.sameConditionsBeforeStart)&&h.sameConditionsBeforeStart>=0&&h.sameConditionsBeforeStart<=h.savedBeforeStart}
export function isMemoryGardenRecord(r){
 try{
  if(!r||typeof r.id!=='string'||!r.id||r.version!=='memory-garden.visual.1'||r.mode!=='adaptive'||r.consent!==true||r.evidenceStatus!=='exploratory'||!iso(r.startedAt)||!iso(r.recordedAt)||r.recordedAt<r.startedAt||!methods.includes(r.inputMethod)||!validHistory(r.knownPriorSaved))return false;
  const {gridSize,objectCount,exposureMs,seed}=r.challenge;
  const c=replayMemoryChallenge({gridSize,objectCount,exposureMs,seed},r.challenge.generatorRevision);
  if(!exact(r.challenge,Object.keys(c))||Object.keys(c).some(k=>k==='targetCells'?JSON.stringify(c[k])!==JSON.stringify(r.challenge[k]):c[k]!==r.challenge[k]))return false;
  if(!exact(r.presentation,['source','elapsedMs'])||r.presentation.source!=='browser_callback_proxy'||!timingEligible(r.presentation.elapsedMs,exposureMs))return false;
  const outcome=scoreMemory({cellCount:gridSize**2,targetCells:c.targetCells,selectedCells:r.selectedCells});
  if(outcome.status!=='scored'||!exact(r.outcome,Object.keys(outcome))||Object.keys(outcome).some(k=>outcome[k]!==r.outcome[k]))return false;
  if(Object.hasOwn(r,'temporalContext')&&!isTemporalContext(r.temporalContext,r.startedAt))return false;
  if(Object.hasOwn(r,'preTaskLink')&&!isPreTaskLink(r.preTaskLink))return false;
  return true;
 }catch{return false}
}
export function loadMemoryGardenRecords(p){
 const raw=Array.isArray(p?.memoryGardenRecords)?p.memoryGardenRecords:[],counts=new Map();
 for(const r of raw)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 return raw.filter(r=>isMemoryGardenRecord(r)&&counts.get(r.id)===1).map(r=>clone(r));
}
export function createMemoryGardenController({newId=()=>globalThis.crypto?.randomUUID?.()||'mg-'+Date.now()+'-'+Math.random().toString(36).slice(2)}={}){
 let session=null;
 function view(){
  const s=session;
  if(!s)return null;
  const {targetCells,...conditions}=s.challenge;
  return clone({id:s.id,phase:s.phase,mode:s.mode,conditions,inputMethod:s.inputMethod,
   ...(s.phase==='present'?{targetCells}:{}),
   ...(s.phase==='complete'?{targetCells,selectedCells:s.selectedCells,outcome:s.outcome,saveEligible:s.mode==='adaptive'&&timingEligible(s.elapsedMs,s.challenge.exposureMs),presentation:{source:'browser_callback_proxy',elapsedMs:s.elapsedMs}}:{})});
 }
 function execute({state,capabilityId,input,commit,clock}){
  const c=MEMORY_SESSION_OPERATIONS.find(x=>x.id===capabilityId);
  validateContractInput(c,input);
  if(!state?.profileId)throw Error('No active profile');
  if(session&&session.profileId!==state.profileId)session=null;
  const source=state.rawProfile&&Object.hasOwn(state.rawProfile,'memoryGardenRecords')?state.rawProfile.memoryGardenRecords:state.memoryGardenRecords??[];
  const records=loadMemoryGardenRecords({memoryGardenRecords:source});
  function rawRecords(){if(!Array.isArray(source))throw Error('Game storage is not a list. Export your raw records first.');return source}
  if(capabilityId==='memory-garden.history'){
   return {records:records.sort((a,b)=>b.startedAt.localeCompare(a.startedAt)||a.id.localeCompare(b.id)).map(r=>({id:r.id,startedAt:r.startedAt,recordedAt:r.recordedAt,version:r.version,inputMethod:r.inputMethod,gridSize:r.challenge.gridSize,objectCount:r.challenge.objectCount,exposureMs:r.challenge.exposureMs,generatorRevision:r.challenge.generatorRevision,presentation:r.presentation,outcome:r.outcome,knownPriorSaved:r.knownPriorSaved,temporalContext:temporalContextView(r),preTask:resolvePreTaskLink(state,r.preTaskLink,r.startedAt).status})),excludedCount:Array.isArray(source)?source.length-records.length:1,evidenceStatus:'exploratory',pooled:false};
  }
  if(capabilityId==='memory-garden.delete'){
   if(!records.some(r=>r.id===input.id))throw Error('Record not found');
   const raw=rawRecords();if(raw.length!==records.length)throw Error('Game storage contains excluded or duplicate records. Export the raw records first.');
   commit(state.profileId,{memoryGardenRecords:raw.filter(r=>r.id!==input.id)});return {id:input.id};
  }
  if(capabilityId==='memory-garden.start'){
   if(session)throw Error('Finish or discard the current round first');
   if(!['recreation','adaptive'].includes(input.mode)||!methods.includes(input.inputMethod))throw RangeError('Invalid game mode or input method');
   if(input.mode==='recreation'&&('temporalContext' in input||'preTaskLink' in input))throw Error('Context is only available for exploratory measurement');
   const challenge=generateMemory(input.request),startedAt=clock();
   if(!iso(startedAt))throw Error('Invalid start clock');
   const temporalContext=input.temporalContext?captureTemporalContext(input.temporalContext,startedAt):null;
   const preTaskLink=input.preTaskLink?validatePreTaskLink(state,input.preTaskLink,startedAt):null;
   session={id:newId(),profileId:state.profileId,mode:input.mode,challenge,inputMethod:input.inputMethod,startedAt,phase:'present',knownPriorSaved:{savedBeforeStart:records.filter(r=>r.recordedAt<startedAt).length,sameConditionsBeforeStart:records.filter(r=>r.recordedAt<startedAt&&conditionKey(r.challenge)===conditionKey(challenge)&&r.inputMethod===input.inputMethod).length},...(temporalContext?{temporalContext}:{}),...(preTaskLink?{preTaskLink}:{})};
   return view();
  }
  if(!session||session.id!==input.sessionId)throw Error('Game round not found');
  const s=session;
  switch(capabilityId){
   case 'memory-garden.presented':
    if(s.phase!=='present'||!elapsedValid(input.elapsedMs))throw Error('Invalid presentation acknowledgement');
    s.elapsedMs=input.elapsedMs;s.phase='recall';return view();
   case 'memory-garden.submit':{
    if(s.phase!=='recall')throw Error('Round is not ready for answers');
    const outcome=scoreMemory({cellCount:s.challenge.gridSize**2,targetCells:s.challenge.targetCells,selectedCells:input.selectedCells});
    if(outcome.status!=='scored')throw Error('Invalid selected squares');
    s.selectedCells=[...input.selectedCells];s.outcome=outcome;s.phase='complete';return view();
   }
   case 'memory-garden.cancel':session=null;return {cancelled:true};
   case 'memory-garden.save':{
    const eligible=reviewEvidence({completed:s.phase==='complete',protocolValid:timingEligible(s.elapsedMs,s.challenge.exposureMs),interrupted:false,acceptedConfiguration:true,measurementConsent:input.consent,configurationMode:s.mode,configurationChanged:false});
    if(eligible.status!=='eligible-exploratory')throw Error('This round is not eligible to save');
    const record={id:s.id,version:'memory-garden.visual.1',mode:'adaptive',evidenceStatus:'exploratory',consent:true,startedAt:s.startedAt,recordedAt:clock(),inputMethod:s.inputMethod,challenge:s.challenge,presentation:{source:'browser_callback_proxy',elapsedMs:s.elapsedMs},selectedCells:s.selectedCells,outcome:s.outcome,knownPriorSaved:s.knownPriorSaved,...(s.temporalContext?{temporalContext:s.temporalContext}:{}),...(s.preTaskLink?{preTaskLink:s.preTaskLink}:{})};
    const raw=rawRecords();if(!isMemoryGardenRecord(record)||raw.some(r=>r?.id===record.id))throw Error('Invalid or duplicate round');
    commit(state.profileId,{memoryGardenRecords:[...raw,record]});
    session=null;return {id:record.id,outcome:clone(record.outcome)};
   }
   default:throw RangeError('Unknown game session operation');
  }
 }
 return {execute,hasSession:()=>!!session,invalidate:()=>{session=null}};
}
