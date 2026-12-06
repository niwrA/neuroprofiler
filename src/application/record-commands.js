/** Independently callable application mutations for existing records. */
import {FACET_TOPICS,createFacetSession,appendFacetSession} from '../domain/facet-measurement.js';
import {createResearchSession,addResearchSession} from '../domain/personal-research.js';
import {createObservationPlan,stopObservationPlan} from '../domain/personal-research-design.js';
import {assessmentInstrument,completeAssessment} from './assessment-instruments.js';
import {validateContextIntake} from './profile-lifecycle.js';
import {legacyProfileProjection} from '../domain/legacy-profile-projection.js';
import {normalizeDashboardPreferences} from './presentation-preferences.js';
import {validateInteractionPreferences} from './interaction-preferences.js';
const str={type:'string'},obj={type:'object'},confirm={const:true},num={type:'number'};
const command=(id,label,properties,required)=>({id,version:'1.0.0',kind:'command',label,description:label,input:{type:'object',additionalProperties:false,properties,required},output:{type:'object',description:'Identifier or completed assessment scope after successful local persistence'},interaction:{sideEffects:true,requiresConfirmation:true,confirmation:'Explicit user confirmation',previewSupported:false},authorization:{subject:'active_local_profile'},privacy:{localOnly:true},lifecycle:{asynchronous:false,idempotencySupported:false},errors:['no_active_profile','invalid_input','storage_failed']});
const remove=(id,label)=>command(id,label,{id:str,confirmed:confirm},['id','confirmed']);
export const RECORD_COMMANDS=Object.freeze([
 command('experience.record','Record recent experience',{topicId:str,contextId:str,occasionDate:str,answers:obj,conditions:obj,note:str,consent:confirm},['topicId','contextId','occasionDate','answers','consent']),
 command('research.record-focused','Record focused check-in',{questionId:str,contextId:str,value:num,context:obj,state:obj,note:str,consent:confirm},['questionId','contextId','value','consent']),
 command('research.create-plan','Create observation plan',{relationId:str,contextId:str,activity:str,baseline:str,intervalBand:str,durationDays:num,reason:str,consent:confirm},['relationId','contextId','activity','baseline','intervalBand','durationDays','consent']),
 command('research.stop-plan','Stop observation plan',{id:str,confirmed:confirm},['id','confirmed']),
 remove('observation.delete-moment','Delete recorded moment'),
 remove('experience.delete','Delete experience'),
 remove('research.delete-focused','Delete focused check-in'),
 remove('research.delete-plan','Delete observation plan'),
 command('profile.save-context-setup','Save context setup',{intake:obj,consent:confirm},['intake','consent']),
 command('profile.set-context-weight','Set representative context weight',{contextId:str,weight:num,consent:confirm},['contextId','weight','consent']),
 command('profile.save-interaction','Save explicit interaction preferences',{preferences:obj,consent:confirm},['preferences','consent']),
 command('profile.save-presentation','Save presentation preferences',{preferences:obj,consent:confirm},['preferences','consent']),
 command('assessment.complete','Complete questionnaire',{contextId:str,answers:obj,conditions:obj,consent:confirm},['contextId','answers','consent']),
]);
export const ASSESSMENT_QUERY={id:'assessment.describe',version:'1.0.0',kind:'query',label:'Describe assessment instrument',description:'Retrieve original verbal scenarios, response options and administration metadata for an available setting.',input:{type:'object',additionalProperties:false,properties:{contextId:str},required:['contextId']},output:{type:'object',description:'Versioned exploratory assessment instrument and items'},interaction:{sideEffects:false,requiresConfirmation:false},authorization:{subject:'active_local_profile'},privacy:{localOnly:true}};
export function validateContractInput(contract,input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw TypeError('Expected input object');
 const props=contract.input.properties||{};
 for(const key of Object.keys(input)){
  if(!Object.hasOwn(props,key))throw TypeError('Unexpected input: '+key);
  const schema=props[key],value=input[key];
  if(Object.hasOwn(schema,'const')&&value!==schema.const)throw Error('Explicit confirmation required: '+key);
  if(schema.type==='string'&&typeof value!=='string')throw TypeError('Expected string: '+key);
  if(schema.type==='number'&&(typeof value!=='number'||!Number.isFinite(value)))throw TypeError('Expected number: '+key);
  if(schema.type==='object'&&(!value||typeof value!=='object'||Array.isArray(value)))throw TypeError('Expected object: '+key);
 }
 for(const key of contract.input.required||[])if(!Object.hasOwn(input,key))throw TypeError('Required input: '+key);
}
const list=(state,key)=>Array.isArray(state[key])?state[key]:[];
function available(state,id){
 if(!list(state,'availableContexts').some(c=>c.id===id))throw Error('Choose an available setting');
}
export const newAssessmentId=()=>globalThis.crypto?.randomUUID?.()||'assessment-'+Date.now()+'-'+Math.random().toString(36).slice(2);
export function executeRecordCommand({state,capabilityId,input,commit,clock,administration}){
 const contract=RECORD_COMMANDS.find(c=>c.id===capabilityId);
 if(!contract)throw RangeError('Unknown record capability');
 validateContractInput(contract,input);
 if(!state?.profileId)throw Error('No active local profile');
 if(typeof commit!=='function')throw Error('Record persistence port unavailable');
 if(Object.hasOwn(input,'contextId'))available(state,input.contextId);
 const now=clock();
 const save=(patch,result)=>{commit(state.profileId,patch);return result};
 switch(capabilityId){
  case 'experience.record':{
   const topic=FACET_TOPICS.find(t=>t.id===input.topicId);
   if(!topic)throw RangeError('Unknown experience topic');
   for(const [key,value] of Object.entries(input.answers)){
    const item=topic.items.find(i=>i.facetId===key);
    if(!item||!item.options.some(o=>o.id===value))throw RangeError('Invalid experience answer: '+key);
   }
   const s=createFacetSession({...input,recordedAt:now});return save({facetSessions:appendFacetSession(list(state,'experiences'),s)},{id:s.id});}
  case 'research.record-focused':{const s=createResearchSession({...input,recordedAt:now});return save({researchSessions:addResearchSession(list(state,'focused'),s)},{id:s.id});}
  case 'research.create-plan':{const p=createObservationPlan({...input,createdAt:now});if(list(state,'plans').some(x=>x.id===p.id))throw Error('Duplicate plan');return save({observationPlans:[...list(state,'plans'),p]},{id:p.id});}
  case 'research.stop-plan':{const plans=list(state,'plans');const p=stopObservationPlan(plans.find(x=>x.id===input.id),now);return save({observationPlans:plans.map(x=>x.id===p.id?p:x)},{id:p.id});}
  case 'profile.save-context-setup':return save({contextIntake:validateContextIntake(input.intake),contextSetupCompleted:true},{saved:true});
  case 'profile.set-context-weight':{
   if(input.contextId==='self'||![1,2,3,4].includes(input.weight)||!legacyProfileProjection(state.assessmentProfile).isContextComplete(input.contextId))throw RangeError('Invalid context weight or unreported context');
   return save({contextWeights:{...state.assessmentProfile.contextWeights,[input.contextId]:input.weight}},{saved:true});
  }
  case 'profile.save-interaction':return save({interactionPreferences:validateInteractionPreferences(input.preferences)},{saved:true});
  case 'profile.save-presentation':return save({dashboardPreferences:normalizeDashboardPreferences(input.preferences)},{saved:true});
  case 'assessment.complete':{if(state.assessmentProfile?.id!==state.profileId)throw Error('Assessment profile scope mismatch');const administrationId=administration?.id??newAssessmentId();const patch=completeAssessment({profile:state.assessmentProfile,...input,recordedAt:now,administrationId,frozenInstrument:administration?.instrument});return save(patch,{contextId:input.contextId,administrationId});}
  default:{
   const target={'observation.delete-moment':['moments','dynamicMoments'],'experience.delete':['experiences','facetSessions'],'research.delete-focused':['focused','researchSessions'],'research.delete-plan':['plans','observationPlans']}[capabilityId];
   if(!target)throw RangeError('Unknown delete capability');
   const records=list(state,target[0]);if(!records.some(x=>x.id===input.id))throw RangeError('Record not found');
   return save({[target[1]]:records.filter(x=>x.id!==input.id)},{id:input.id});
  }
 }
}
export function describeAssessment(state,input){
 validateContractInput(ASSESSMENT_QUERY,input);available(state,input.contextId);
 if(state.assessmentProfile?.id!==state.profileId)throw Error('Assessment profile scope mismatch');
 return assessmentInstrument({contextId:input.contextId,contextIntake:state.assessmentProfile?.contextIntake});
}
