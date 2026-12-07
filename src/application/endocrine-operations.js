import {endocrineDefinition,createEndocrineRecord,loadEndocrineRecords,endocrineHistory} from '../domain/endocrine-lifespan.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},obj={type:'object'},confirm={const:true};
const contract=(id,label,properties={},kind='query')=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},output:{type:'object',description:'Endocrine definition, descriptive history or persistence receipt'},interaction:{sideEffects:kind==='command',requiresConfirmation:kind==='command'},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:id!=='endocrine.catalog'},errors:['invalid_input','storage_failed']});
export const ENDOCRINE_OPERATIONS=Object.freeze([
 contract('endocrine.catalog','Describe endocrine regulation across the lifespan'),
 contract('endocrine.history','Read voluntary endocrine observations'),
 contract('endocrine.record','Save voluntary endocrine observation',{observedDate:str,stage:{type:['object','null']},bleeding:{type:['string','null']},hormonalContext:{type:['string','null']},symptoms:obj,consent:confirm},'command'),
 contract('endocrine.delete','Delete endocrine observation',{id:str,confirmed:confirm},'command')
]);
export function executeEndocrine({state,capabilityId,input,commit,clock,newId=newAssessmentId}){
 validateContractInput(ENDOCRINE_OPERATIONS.find(c=>c.id===capabilityId),input);
 if(!state?.profileId)throw Error('No active profile');
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'endocrineRecords')?state.rawProfile.endocrineRecords:state.endocrineRecords??[];
 switch(capabilityId){
  case 'endocrine.catalog':return endocrineDefinition();
  case 'endocrine.history':return endocrineHistory(raw);
  case 'endocrine.record':{
   const r=createEndocrineRecord({...input,id:newId(),recordedAt:clock()});
   if(!Array.isArray(raw))throw Error('Invalid stored records');
   if(raw.some(x=>x?.id===r.id))throw Error('Duplicate observation ID');
   commit(state.profileId,{endocrineRecords:[...raw,r]});return {id:r.id};
  }
  case 'endocrine.delete':if(!loadEndocrineRecords({endocrineRecords:raw}).some(r=>r.id===input.id))throw Error('Record not found');commit(state.profileId,{endocrineRecords:raw.filter(r=>r?.id!==input.id)},{deleteObservationId:input.id});return {id:input.id};
  default:throw Error('Unknown endocrine operation');
 }
}
