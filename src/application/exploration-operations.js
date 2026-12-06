import {explorationCatalog,createExploration,loadExplorationRecords,explorationEvidence} from '../domain/personal-context-exploration.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},confirm={const:true};
const contract=(id,label,properties={},kind='query')=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},output:{type:'object',description:'Descriptive exploration report or persistence receipt'},interaction:{sideEffects:kind==='command',requiresConfirmation:kind==='command'},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','storage_failed']});
export const EXPLORATION_OPERATIONS=Object.freeze([
 contract('exploration.catalog','Describe personal exploration options'),
 contract('exploration.history','Read saved personal explorations'),
 contract('exploration.evidence','Read topic-relevant appraisals and contrasts',{contextId:str,relationId:str}),
 contract('exploration.record','Save voluntary personal exploration',{contextId:str,topicId:str,appraisal:str,goal:str,contrast:{type:['object','null']},consent:confirm},'command'),
 contract('exploration.delete','Delete personal exploration',{id:str,confirmed:confirm},'command')
]);
export function executeExploration({state,capabilityId,input,commit,clock,newId=newAssessmentId}){
 validateContractInput(EXPLORATION_OPERATIONS.find(c=>c.id===capabilityId),input);
 if(!state?.profileId)throw Error('No active profile');
 const records=loadExplorationRecords({explorationRecords:state.explorationRecords});
 switch(capabilityId){
  case 'exploration.catalog':return {...explorationCatalog(),contexts:state.availableContexts||[]};
  case 'exploration.history':return explorationEvidence(records);
  case 'exploration.evidence':return explorationEvidence(records,input);
  case 'exploration.record':{
   if(!state.availableContexts?.some(c=>c.id===input.contextId))throw Error('Choose an available setting');
   const r=createExploration({...input,id:newId(),recordedAt:clock()});
   if(records.some(x=>x.id===r.id))throw Error('Duplicate exploration ID');
   commit(state.profileId,{explorationRecords:[...records,r]});return {id:r.id};
  }
  case 'exploration.delete':{
   if(!records.some(r=>r.id===input.id))throw Error('Record not found');
   commit(state.profileId,{explorationRecords:records.filter(r=>r.id!==input.id)});return {id:input.id}
  }
  default:throw Error('Unknown exploration operation')
 }
}
