import {CORE,INQUIRY_ID,INQUIRY_VERSION,inquiryCatalog,responseFor,selectedItems,suggestedTopics,loadInquiryRecords,isInquiryRecord,inquiryEvidence} from '../domain/functional-inquiry.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},confirm={const:true};
const contract=(id,label,properties={},kind='command')=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},output:{type:'object',description:'Versioned inquiry descriptor, session or report'},interaction:{sideEffects:kind==='command',requiresConfirmation:Object.values(properties).some(p=>p.const===true)},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','session_not_found','scope_changed','storage_failed']});
export const INQUIRY_OPERATIONS=Object.freeze([
 contract('inquiry.catalog','Describe functional inquiry',{},'query'),contract('inquiry.current','Read inquiry session',{},'query'),contract('inquiry.history','Read saved inquiry history',{},'query'),contract('inquiry.evidence','Read descriptive functional reports',{contextId:str,relationId:str},'query'),
 contract('inquiry.start','Start inquiry',{contextId:str}),contract('inquiry.answer','Record answer to displayed item',{sessionId:str,itemId:str,responseId:str}),contract('inquiry.previous','Return to previous item',{sessionId:str}),contract('inquiry.select','Choose optional follow-up topics',{sessionId:str,topicIds:{type:'array'}}),contract('inquiry.finish','Save inquiry',{sessionId:str,consent:confirm}),contract('inquiry.cancel','Discard inquiry',{sessionId:str,confirmed:confirm}),contract('inquiry.delete','Delete saved inquiry',{id:str,confirmed:confirm})
]);
const clone=x=>JSON.parse(JSON.stringify(x));
export function createInquiryController({newId=newAssessmentId}={}){
 let s=null;
 const items=()=>s.phase==='core'?CORE:s.phase==='followup'?selectedItems(s.selectedTopics):[];
 const view=()=>s?clone({id:s.id,contextId:s.contextId,phase:s.phase,index:s.index,item:items()[s.index]??null,total:items().length,currentAnswer:s.answers[items()[s.index]?.id]??null,answeredCount:Object.keys(s.answers).length,selectedTopics:s.selectedTopics,suggestions:s.phase==='select'?suggestedTopics(s.answers):[],review:s.phase==='ready'?[...CORE,...selectedItems(s.selectedTopics)].map(i=>({itemId:i.id,text:i.text,responseId:s.answers[i.id],label:responseFor(s.answers[i.id]).label})):[]}):null;
 function execute({state,capabilityId,input,commit,clock}){
  validateContractInput(INQUIRY_OPERATIONS.find(c=>c.id===capabilityId),input);
  if(!state?.profileId)throw Error('No active profile');
  if(s&&s.profileId!==state.profileId)s=null;
  const rawRecords=state.rawProfile&&Object.hasOwn(state.rawProfile,'inquiryRecords')?state.rawProfile.inquiryRecords:state.inquiryRecords??[];
  const records=loadInquiryRecords({inquiryRecords:rawRecords});
  switch(capabilityId){
   case 'inquiry.catalog':return {...inquiryCatalog(),contexts:state.availableContexts||[]};
   case 'inquiry.current':return {session:view()};
   case 'inquiry.history':return {records:records.map(r=>({id:r.id,recordedAt:r.recordedAt,contextId:r.contextId,version:r.version,answered:r.responses.filter(a=>responseFor(a.responseId).kind==='ordinal').length,administered:r.responses.length,selectedTopics:r.selectedTopics})).reverse()};
   case 'inquiry.evidence':return inquiryEvidence(records,input);
   case 'inquiry.delete':if(!records.some(r=>r.id===input.id))throw Error('Record not found');
    if(rawRecords.length!==records.length)throw Error('This collection contains excluded or duplicate records. Export the raw records before resolving the storage issue; no records were overwritten.');
    commit(state.profileId,{inquiryRecords:records.filter(r=>r.id!==input.id)});return {id:input.id};
   case 'inquiry.start':if(s)throw Error('Complete or discard current inquiry');if(!state.availableContexts?.some(c=>c.id===input.contextId))throw Error('Choose an available setting');s={id:newId(),profileId:state.profileId,contextId:input.contextId,startedAt:clock(),phase:'core',index:0,answers:{},selectedTopics:[]};return view();
  }
  if(!s||s.id!==input.sessionId)throw Error('Inquiry session not found');
  switch(capabilityId){
   case 'inquiry.answer':{
    const current=items()[s.index];
    if(!current||current.id!==input.itemId||!responseFor(input.responseId))throw Error('Stale item or invalid response');
    s.answers[current.id]=input.responseId;
    if(s.index+1<items().length)s.index++;else{s.phase=s.phase==='core'?'select':'ready';s.index=0}
    return view();
   }
   case 'inquiry.previous':
    if(s.phase==='ready'){s.phase=s.selectedTopics.length?'followup':'select';s.index=s.selectedTopics.length?selectedItems(s.selectedTopics).length-1:0}
    else if(s.phase==='select'){s.phase='core';s.index=CORE.length-1}
    else if(s.phase==='followup'&&s.index===0){s.phase='select';s.index=0}
    else s.index=Math.max(0,s.index-1);
    return view();
   case 'inquiry.select':{
    if(s.phase!=='select')throw Error('Not choosing follow-ups');
    const next=selectedItems(input.topicIds);
    const samePath=s.selectedTopics.length===input.topicIds.length&&s.selectedTopics.every((id,i)=>id===input.topicIds[i]);
    s.selectedTopics=[...input.topicIds];
    // Preserve answers on ordinary back navigation, not when the optional path changes.
    if(!samePath)for(const key of Object.keys(s.answers))if(!CORE.some(i=>i.id===key))delete s.answers[key];
    s.phase=next.length?'followup':'ready';s.index=0;return view();
   }
   case 'inquiry.cancel':s=null;return {cancelled:true};
   case 'inquiry.finish':{
    if(s.phase!=='ready')throw Error('Finish the questions first');
    if(!state.availableContexts?.some(c=>c.id===s.contextId))throw Error('Setting no longer available');
    const record={id:s.id,instrumentId:INQUIRY_ID,version:INQUIRY_VERSION,referencePeriod:'last_four_weeks',contextId:s.contextId,startedAt:s.startedAt,recordedAt:clock(),selectedTopics:s.selectedTopics,responses:[...CORE,...selectedItems(s.selectedTopics)].map(i=>({itemId:i.id,responseId:s.answers[i.id]})),consent:true};
    if(!Array.isArray(rawRecords))throw Error('Inquiry history could not be read. Export the raw records before resolving the storage issue.');
    if(!isInquiryRecord(record)||rawRecords.some(r=>r?.id===record.id))throw Error('Invalid or duplicate inquiry record');
    commit(state.profileId,{inquiryRecords:[...rawRecords,record]});s=null;return {id:record.id};
   }
   default:throw Error('Unknown inquiry operation');
  }
 }
 return {execute,invalidate:()=>{s=null},hasSession:()=>!!s};
}
