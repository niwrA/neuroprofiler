import {loadMemoryGardenRecords} from './memory-garden-session.js';
import {loadAnchorStarts} from '../domain/anchor-start-exposure.js';
import {migrateLegacyObservations} from '../domain/measurement.js';
import {migrateContextSessions} from '../domain/context-model.js';
import {migrateResearchSessions} from '../domain/personal-research.js';
import {loadFacetSessions} from '../domain/facet-measurement.js';
import {loadMoments} from '../domain/individual-dynamics.js';
import {loadObservationPlans} from '../domain/personal-research-design.js';
import {loadRecallRecords} from '../domain/sequence-recall.js';
import {loadResponseRecords} from '../domain/response-speed.js';
import {loadPatternRecords} from '../domain/pattern-recognition.js';
import {loadProgrammes} from '../domain/longitudinal-programme.js';
import {loadLearningRecords} from '../domain/paired-associate-learning.js';
import {loadInquiryRecords} from '../domain/functional-inquiry.js';
import {loadExplorationRecords} from '../domain/personal-context-exploration.js';
import {loadPhysiologyRecords} from '../domain/physiological-regulation.js';
import {loadEndocrineRecords} from '../domain/endocrine-lifespan.js';
/** Pure profile collection transitions. Storage-first adapter publishes only after write. */
import {defaults,stats,contexts,contextIntakeFields} from '../data.js';
import {defaultDashboardPreferences,normalizeDashboardPreferences} from './presentation-preferences.js';
import {defaultInteractionPreferences,normalizeInteractionPreferences} from './interaction-preferences.js';
export const DEFAULT_CONTEXT_INTAKE=Object.freeze({workType:'knowledge',workSetting:'shared',learningType:'self',living:'alone',relationship:'none',friendsPattern:'small'});
const copy=x=>JSON.parse(JSON.stringify(x));
export function newLocalProfile({id,name,now,reset=false}){
 if(typeof id!=='string'||!id||typeof name!=='string'||!name.trim()||!Number.isFinite(Date.parse(now)))throw TypeError('Invalid profile identity');
 return {id,name:name.trim(),scores:reset?{...defaults}:Object.fromEntries(stats.map(s=>[s.id,50])),answers:{},observations:[],contextSessions:[],assessmentAdministrations:[],researchSessions:[],facetSessions:[],dynamicMoments:[],observationPlans:[],memoryGardenRecords:[],recallRecords:[],responseRecords:[],patternRecords:[],learningRecords:[],longitudinalProgrammes:[],anchorExposureStarts:[],inquiryRecords:[],explorationRecords:[],physiologyRecords:[],endocrineRecords:[],dashboardPreferences:defaultDashboardPreferences(),interactionPreferences:defaultInteractionPreferences(),contextIntake:{},contextAnswers:{},contextScores:{},contextWeights:{},contextSetupCompleted:false,completed:false,createdAt:now,updatedAt:now};
}
export function normalizeCollection(data){
 if(!data||!Array.isArray(data.profiles)||!data.profiles.length)throw Error('Invalid profile collection');
 const ids=data.profiles.map(p=>p?.id);
 if(ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)throw Error('Invalid profile identifiers');
 if(data.profiles.some(p=>typeof p.name!=='string'||!p.name.trim()))throw Error('Invalid profile names');
 const activeProfileId=ids.includes(data.activeProfileId)?data.activeProfileId:ids[0];
 const compareProfileIds=[...new Set(Array.isArray(data.compareProfileIds)?data.compareProfileIds.filter(id=>ids.includes(id)):[])].slice(0,5);
 return {profiles:copy(data.profiles),activeProfileId,compareProfileIds:compareProfileIds.length?compareProfileIds:ids.slice(0,5)};
}
export function transitionProfiles(current,action,{now,newId}={}){
 const state=normalizeCollection(current);
 const active=state.profiles.find(p=>p.id===state.activeProfileId);
 switch(action.type){
  case 'create':{if(state.profiles.some(p=>p.id===newId))throw Error('Duplicate profile');const p=newLocalProfile({id:newId,name:action.name,now});state.profiles.push(p);state.activeProfileId=p.id;if(state.compareProfileIds.length<5)state.compareProfileIds.push(p.id);break;}
  case 'switch':if(!state.profiles.some(p=>p.id===action.id))throw Error('Profile not found');state.activeProfileId=action.id;break;
  case 'rename':if(typeof action.name!=='string'||!action.name.trim())throw Error('Name required');active.name=action.name.trim();active.updatedAt=now;break;
  case 'delete':if(action.confirmed!==true||state.profiles.length<=1)throw Error('Deletion not permitted');state.profiles=state.profiles.filter(p=>p.id!==active.id);state.activeProfileId=state.profiles[0].id;state.compareProfileIds=state.compareProfileIds.filter(id=>id!==active.id);break;
  case 'compare':if(!state.profiles.some(p=>p.id===action.id))throw Error('Profile not found');if(state.compareProfileIds.includes(action.id)){if(state.compareProfileIds.length>1)state.compareProfileIds=state.compareProfileIds.filter(id=>id!==action.id)}else if(state.compareProfileIds.length<5)state.compareProfileIds.push(action.id);break;
  case 'reset':if(action.confirmed!==true)throw Error('Reset confirmation required');return normalizeCollection({profiles:[newLocalProfile({id:newId,name:action.name,now,reset:true})],activeProfileId:newId,compareProfileIds:[newId]});
  default:throw RangeError('Unknown profile action');
 }
 return normalizeCollection(state);
}
export function validateContextIntake(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==contextIntakeFields.length)throw Error('Complete context setup');
 for(const field of contextIntakeFields)if(!field.options.some(o=>o[0]===value[field.id]))throw RangeError('Invalid context option: '+field.id);
 return {...value};
}

export function availableContextsFor(intake={}){
 return contexts.filter(c=>c.id==='work'?intake.workType!=='none':c.id==='learning'?intake.learningType!=='none':c.id==='partner'?intake.relationship!=='none':true);
}
export function initializeProfiles(repository,{now,newId,name}){
 const stored=repository.read();
 if(stored!==null){
  const next=normalizeCollection(stored);let changed=false;
  for(const profile of next.profiles){
   if(profile.observations===undefined){profile.observations=migrateLegacyObservations(profile,now);changed=true}
  }
  if(changed)repository.write(next);
  return next;
 }
 const legacy=repository.readLegacy();
 const first=newLocalProfile({id:newId,name,now,reset:true});
 if(legacy!==null){
  if(typeof legacy!=='object'||Array.isArray(legacy))throw Error('Invalid legacy profile');
  first.scores={...first.scores,...(legacy.scores||{})};
  first.answers=legacy.assessmentAnswers||{};
  first.completed=Object.keys(first.answers).length>0;
  // Migrate explicit original answers once; retain the old key until explicit reset.
  delete first.observations;
  first.observations=migrateLegacyObservations(first,now);
 }
 const next=normalizeCollection({profiles:[first],activeProfileId:first.id,compareProfileIds:[first.id]});
 repository.write(next);
 return next;
}

export function hydrateProfileView(target){
 const saved=copy(target);
 return {scores:Object.fromEntries(stats.map(s=>[s.id,saved.scores?.[s.id]??50])),answers:saved.answers||{},contextIntake:{...DEFAULT_CONTEXT_INTAKE,...saved.contextIntake},contextAnswers:saved.contextAnswers||{},contextScores:saved.contextScores||{},contextWeights:saved.contextWeights||{},contextSetupCompleted:Boolean(saved.contextSetupCompleted),observations:migrateLegacyObservations(saved),contextSessions:migrateContextSessions(saved),assessmentAdministrations:Array.isArray(saved.assessmentAdministrations)?saved.assessmentAdministrations:[],researchSessions:migrateResearchSessions(saved),facetSessions:loadFacetSessions(saved),dynamicMoments:loadMoments(saved),observationPlans:loadObservationPlans(saved),memoryGardenRecords:loadMemoryGardenRecords(saved),recallRecords:loadRecallRecords(saved),responseRecords:loadResponseRecords(saved),patternRecords:loadPatternRecords(saved),learningRecords:loadLearningRecords(saved),longitudinalProgrammes:loadProgrammes(saved),anchorExposureStarts:loadAnchorStarts(saved),inquiryRecords:loadInquiryRecords(saved),explorationRecords:loadExplorationRecords(saved),physiologyRecords:loadPhysiologyRecords(saved),endocrineRecords:loadEndocrineRecords(saved),dashboardPreferences:normalizeDashboardPreferences(saved.dashboardPreferences),interactionPreferences:normalizeInteractionPreferences(saved.interactionPreferences)};
}
