/** Local workspace runtime: storage and active scope, independent of any renderer.
 * The repository is injected. Only successful writes publish a new committed snapshot.
 * This is a local profile boundary, not authentication or an atomic multi-tab lock.
 */
import {inspectProgrammeCollection} from '../domain/longitudinal-programme.js';
import {createWorkspaceCapabilities} from '../application/workspace-capabilities.js';
import {initializeProfiles,hydrateProfileView,availableContextsFor,normalizeCollection} from '../application/profile-lifecycle.js';
const clone=value=>JSON.parse(JSON.stringify(value));
const patchKeys=new Set(['scores','answers','observations','contextSessions','assessmentAdministrations','researchSessions','facetSessions','dynamicMoments','observationPlans','memoryGardenRecords','recallRecords','responseRecords','patternRecords','learningRecords','longitudinalProgrammes','anchorExposureStarts','inquiryRecords','explorationRecords','physiologyRecords','endocrineRecords','dashboardPreferences','interactionPreferences','contextIntake','contextAnswers','contextScores','contextWeights','contextSetupCompleted','completed']);
const appendablePilotCollections=new Set(['memoryGardenRecords','recallRecords','responseRecords','patternRecords','learningRecords','inquiryRecords','explorationRecords','physiologyRecords','endocrineRecords']);
const personalExports=new Set(['export.summary','export.raw','export.portable-preview','export.portable']);
const collections=['observations','contextSessions','assessmentAdministrations','researchSessions','facetSessions','dynamicMoments','observationPlans','memoryGardenRecords','recallRecords','responseRecords','patternRecords','learningRecords','longitudinalProgrammes','anchorExposureStarts','inquiryRecords','explorationRecords','physiologyRecords','endocrineRecords'];
export function createLocalWorkspace({repository,initialName,newProfileId,clock=()=>new Date().toISOString()}){
 if(typeof newProfileId!=='function'||typeof clock!=='function'||!repository)throw TypeError('Workspace ports required');
 let collection=initializeProfiles(repository,{now:clock(),newId:newProfileId(),name:initialName});
 let checkExportFreshness=repository.captureFreshness?.();
 let revision=0,scopeRevision=0,warning='';
 let raw=collection.profiles.find(p=>p.id===collection.activeProfileId),view=hydrateProfileView(raw);
 function readActive(){
  return {profileId:raw.id,availableContexts:availableContextsFor(view.contextIntake),moments:view.dynamicMoments,experiences:view.facetSessions,focused:view.researchSessions,plans:view.observationPlans,memoryGardenRecords:view.memoryGardenRecords,recallRecords:view.recallRecords,responseRecords:view.responseRecords,patternRecords:view.patternRecords,learningRecords:view.learningRecords,longitudinalProgrammes:view.longitudinalProgrammes,anchorExposureStarts:view.anchorExposureStarts,inquiryRecords:view.inquiryRecords,explorationRecords:view.explorationRecords,physiologyRecords:view.physiologyRecords,endocrineRecords:view.endocrineRecords,assessmentProfile:{id:raw.id,name:raw.name,contextIntake:view.contextIntake,scores:view.scores,observations:view.observations,contextAnswers:view.contextAnswers,contextScores:view.contextScores,contextSessions:view.contextSessions,assessmentAdministrations:view.assessmentAdministrations,contextWeights:view.contextWeights,contextSetupCompleted:view.contextSetupCompleted},rawProfile:raw};
 }
 function commitCollection(next,{type}={}){
  const prepared=normalizeCollection(next);
  const nextRaw=prepared.profiles.find(p=>p.id===prepared.activeProfileId);
  const nextView=hydrateProfileView(nextRaw);
  const scopeChanged=raw.id!==nextRaw.id||type==='reset';
  // Hydrate before writing so invalid data cannot publish a partially updated view.
  repository.write(prepared);
  checkExportFreshness=repository.captureFreshness?.();
  collection=prepared;raw=nextRaw;view=nextView;revision++;
  if(scopeChanged)scopeRevision++;
  warning='';
  if(type==='reset'){
   try{repository.removeLegacy()}catch{warning='The current collection was reset, but the older legacy storage key could not be removed.'}
  }
 }
 function commitPatch(profileId,patch,{appendOnlyMoments=false,deleteObservationId=null}={}){
  if(profileId!==raw.id)throw Error('Active profile changed');
  if(!patch||typeof patch!=='object'||Array.isArray(patch)||Object.keys(patch).some(k=>!patchKeys.has(k)))throw Error('Unsupported profile patch');
  for(const key of collections){
   if(!Object.hasOwn(patch,key)||raw[key]===undefined)continue;
   if(key==='anchorExposureStarts'&&Array.isArray(patch[key])&&patch[key].length===0)continue; // confirmed clearing permits malformed evidence removal
   if(key==='longitudinalProgrammes'&&Array.isArray(raw[key])&&raw[key].length!==view[key].length){
    const before=inspectProgrammeCollection(raw[key]),after=inspectProgrammeCollection(patch[key]);
    if(before.excludedCount===0&&after.excludedCount===0&&
     JSON.stringify(before.protectedProgrammes)===JSON.stringify(after.protectedProgrammes))continue;
   }
   if((appendablePilotCollections.has(key)||(appendOnlyMoments&&key==='dynamicMoments'))&&Array.isArray(raw[key])&&Array.isArray(patch[key])&&
    patch[key].length===raw[key].length+1&&JSON.stringify(patch[key].slice(0,-1))===JSON.stringify(raw[key]))continue;
   if(deleteObservationId!==null&&['physiologyRecords','endocrineRecords'].includes(key)&&
    Array.isArray(raw[key])&&Array.isArray(patch[key])&&view[key].some(r=>r.id===deleteObservationId)&&
    JSON.stringify(patch[key])===JSON.stringify(raw[key].filter(r=>r?.id!==deleteObservationId)))continue;
   if(!Array.isArray(raw[key])||raw[key].length!==view[key].length)throw Error('This collection contains excluded or duplicate records. Export the raw records before resolving the storage issue; no records were overwritten.');
  }
  const clean=clone(patch);
  const next={...collection,profiles:collection.profiles.map(p=>p.id===profileId?{...p,...clean,updatedAt:clock()}:p)};
  commitCollection(next,{type:'patch'});
 }
 const api=createWorkspaceCapabilities({readActive,persistMoments:(id,next)=>commitPatch(id,{dynamicMoments:next},{appendOnlyMoments:true}),commitProfilePatch:commitPatch,readCollection:()=>collection,commitCollection,newProfileId,clock});
 function snapshot(){
  // A UI never receives raw records just to render a header or settings.
  return clone({revision,scopeRevision,warning,activeProfile:{id:raw.id,name:raw.name,completed:Boolean(raw.completed)},compareProfileIds:collection.compareProfileIds,contextIntake:view.contextIntake,contextWeights:view.contextWeights,contextScores:view.contextScores,contextSetupCompleted:view.contextSetupCompleted,scores:view.scores,dashboardPreferences:view.dashboardPreferences,interactionPreferences:view.interactionPreferences});
 }
 function execute(id,input={}){
  if(!personalExports.has(id))return api.execute(id,input);
  if(!checkExportFreshness)throw Error('Local workspace freshness is unavailable. Reload this page before exporting; no file was created.');
  // Check before deriving private data and again before returning it to the caller.
  // This is a conservative current-byte check, not an atomic inter-tab lock.
  checkExportFreshness();
  const result=api.execute(id,input);
  checkExportFreshness();
  return result;
 }
 return Object.freeze({execute,describe:api.describe,momentInstrument:api.momentInstrument,snapshot,revision:()=>revision});
}
