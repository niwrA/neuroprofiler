import {physiologyDefinition,createPhysiologyRecord,loadPhysiologyRecords,physiologyHistory,simulateSleepPressure} from '../domain/physiological-regulation.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},obj={type:'object'},num={type:'number'},confirm={const:true};
const contract=(id,label,properties={},kind='query',required=Object.keys(properties))=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required},output:{type:'object',description:'Physiological definition, descriptive observations or illustrative simulation'},interaction:{sideEffects:kind==='command',requiresConfirmation:kind==='command'},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:!['physiology.catalog','physiology.simulate-sleep'].includes(id)},errors:['invalid_input','storage_failed']});
export const PHYSIOLOGY_OPERATIONS=Object.freeze([
 contract('physiology.catalog','Describe biological regulation and observation protocol'),
 contract('physiology.history','Read physiological observations',{contextId:str}),
 contract('physiology.record','Save voluntary physiological observation',{contextId:str,reports:obj,timing:obj,glucose:{type:['object','null']},consent:confirm},'command'),
 contract('physiology.delete','Delete physiological observation',{id:str,confirmed:confirm},'command'),
 contract('physiology.simulate-sleep','Illustrate homeostatic sleep pressure',{initial:num,wakeHours:num,sleepHours:num,wakeTau:num,sleepTau:num},'query',[])
]);
export function executePhysiology({state,capabilityId,input,commit,clock,newId=newAssessmentId}){
 validateContractInput(PHYSIOLOGY_OPERATIONS.find(c=>c.id===capabilityId),input);
 if(!state?.profileId)throw Error('No active profile');
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'physiologyRecords')?state.rawProfile.physiologyRecords:state.physiologyRecords??[];
 switch(capabilityId){
  case 'physiology.catalog':return {...physiologyDefinition(),contexts:state.availableContexts||[]};
  case 'physiology.history':return physiologyHistory(raw,input);
  case 'physiology.simulate-sleep':return simulateSleepPressure(input);
  case 'physiology.record':{
   if(!state.availableContexts?.some(c=>c.id===input.contextId))throw Error('Choose an available setting');
   const r=createPhysiologyRecord({...input,id:newId(),recordedAt:clock()});
   if(!Array.isArray(raw))throw Error('Invalid stored records');
   if(raw.some(x=>x?.id===r.id))throw Error('Duplicate observation ID');
   commit(state.profileId,{physiologyRecords:[...raw,r]});return {id:r.id};
  }
  case 'physiology.delete':if(!loadPhysiologyRecords({physiologyRecords:raw}).some(r=>r.id===input.id))throw Error('Record not found');commit(state.profileId,{physiologyRecords:raw.filter(r=>r?.id!==input.id)},{deleteObservationId:input.id});return {id:input.id};
  default:throw Error('Unknown physiological operation');
 }
}
