import {buildOutcomeSeries} from '../domain/longitudinal-series.js';
import {reviewAnchorStarts,rawAnchorStarts} from '../domain/anchor-start-exposure.js';
import {ANCHORS,createProgramme,calendar,normalizeSchedule,inspectProgrammeCollection,anchorReferences,reviewProgramme,transitionProgramme,attachAnchor,attachmentCandidates,snapshotGuidance,skipOccurrence,savedExposureSummary} from '../domain/longitudinal-programme.js';
import {validateContractInput,newAssessmentId} from './record-commands.js';
const str={type:'string'},obj={type:'object'},confirm={const:true};
const contract=(id,label,properties={},write=false)=>({id,version:'1.0.0',kind:write?'command':'query',label,description:label,input:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},output:{type:'object',description:'Scoped longitudinal programme data'},interaction:{sideEffects:write,requiresConfirmation:write},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:true},errors:['invalid_input','storage_failed']});
export const LONGITUDINAL_OPERATIONS=[
 contract('longitudinal.catalog','Describe supported repeated anchor tasks'),
 contract('longitudinal.preview','Preview civil-time schedule',{request:obj}),
 contract('longitudinal.history','Review local programmes and coverage'),
 contract('longitudinal.exposures','Review known saved anchor exposure and opted-in starts'),
 contract('longitudinal.outcome-series','Review descriptive anchor outcome series',{programmeId:{type:['string','null']}}),
 contract('longitudinal.attachment-candidates','List eligible new saved result links',{id:str,occurrenceId:str}),
 contract('longitudinal.snapshot-guidance','Review current required anchor launch guidance',{id:str,occurrenceId:str}),
 contract('longitudinal.clear-anchor-starts','Clear retained anchor start evidence only',{confirmed:confirm},true),
 contract('longitudinal.create','Create fixed local measurement programme',{request:obj,confirmed:confirm},true),
 contract('longitudinal.transition','Pause, resume or stop programme',{id:str,type:str,confirmed:confirm},true),
 contract('longitudinal.attach','Attach a saved anchor explicitly',{id:str,occurrenceId:str,kind:str,recordId:str,confirmed:confirm},true),
 contract('longitudinal.skip','Skip an unstarted occurrence',{id:str,occurrenceId:str,confirmed:confirm},true),
 contract('longitudinal.delete','Delete programme and links, retain task results',{id:str,confirmed:confirm},true)
];
export function executeLongitudinal({state,capabilityId,input,commit,clock,newId=newAssessmentId}){
 const c=LONGITUDINAL_OPERATIONS.find(x=>x.id===capabilityId);
 if(!c)throw Error('Unknown longitudinal capability');
 validateContractInput(c,input);
 if(!state?.profileId)throw Error('No active profile');
 if(capabilityId==='longitudinal.catalog')return {anchors:ANCHORS,minimumWeeks:4,maximumWeeks:12,defaultWeeks:8,defaultWindowMinutes:30,limitations:['Only saved completed visual recall and response-speed records are eligible anchors.','Fixed local schedule uses the selected timezone, even during travel.','Nonexistent or ambiguous civil times are unavailable, never shifted.','A missed or incomplete snapshot is not a cognitive score.']};
 if(capabilityId==='longitudinal.preview'){const request=normalizeSchedule(input.request),occurrences=calendar(request);return {request,nominalCount:occurrences.length,unavailableCount:occurrences.filter(o=>!o.plannedUtc).length,occurrences}}
 if(capabilityId==='longitudinal.exposures'){
 const saved=savedExposureSummary(state);
 return {...saved,...reviewAnchorStarts(state,saved.entries),scope:'saved_completed_anchor_records_and_opted_in_starts',limitations:['Start markers require separate opt-in and may be cleared. A marker does not prove a stimulus was seen or any trial completed.','A missing saved result may reflect discard, interruption, deletion or a session not yet saved.','Saved results and starts may refer to the same attempt; do not sum them.','Preview, outside and other instrument exposures remain unobserved.','Administration and protocol strata must not be pooled.']};
 }
 if(capabilityId==='longitudinal.clear-anchor-starts'){
 const raw=rawAnchorStarts(state);if(!Array.isArray(raw)||raw.length)commit(state.profileId,{anchorExposureStarts:[]});
 return {cleared:true};
 }
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'longitudinalProgrammes')?state.rawProfile.longitudinalProgrammes:state.longitudinalProgrammes??[];
 const {programmes,protectedProgrammes,timezoneReview,excludedCount}=inspectProgrammeCollection(raw),refs=anchorReferences(state),now=clock();
 if(capabilityId==='longitudinal.history')return {asOf:now,programmes:programmes.map(p=>reviewProgramme(p,refs,now)),eligibleRecords:refs,timezoneReview,excludedCount};
 if(capabilityId==='longitudinal.outcome-series')return buildOutcomeSeries(state,{programmeId:input.programmeId,programmes,now});
 if(capabilityId==='longitudinal.snapshot-guidance'){
  const p=programmes.find(x=>x.id===input.id);if(!p)throw Error('Unknown programme');
  return snapshotGuidance(p,input.occurrenceId,refs,now,excludedCount===0);
 }
 if(capabilityId==='longitudinal.attachment-candidates'){
  if(excludedCount!==0||protectedProgrammes.some(x=>x.id===input.id))return {status:'unavailable',records:[],reason:'Resolve excluded programme records before attaching; private export retains them.'};
  const p=programmes.find(x=>x.id===input.id);if(!p)throw Error('Unknown programme');
  return {status:'available',records:attachmentCandidates(p,input.occurrenceId,refs,now,[...programmes,...protectedProgrammes]),reason:null};
 }
 if(excludedCount!==0)throw Error('Resolve excluded programme records before modifying the collection; private export retains them');
 const save=next=>commit(state.profileId,{longitudinalProgrammes:next});
 if(capabilityId==='longitudinal.create'){
  const p=createProgramme({id:newId(),createdAt:now,request:input.request});
  if(raw.some(x=>x?.id===p.id))throw Error('Duplicate programme identity');
  save([...raw,p]);return reviewProgramme(p,refs,now);
 }
 if(protectedProgrammes.some(x=>x.id===input.id))throw Error('This stored schedule needs timezone review; the original is unchanged');
 const p=programmes.find(x=>x.id===input.id);if(!p)throw Error('Unknown programme');
 if(capabilityId==='longitudinal.delete'){save(raw.filter(x=>x.id!==p.id));return {id:p.id,deleted:true}}
 let next;
 switch(capabilityId){
 case 'longitudinal.transition':next=transitionProgramme(p,{...input,now});break;
 case 'longitudinal.attach':next=attachAnchor(p,{...input,now},refs,[...programmes,...protectedProgrammes]);break;
 case 'longitudinal.skip':next=skipOccurrence(p,{...input,now});break;
 default:throw Error('Unknown longitudinal command');
 }
 if(next!==p)save(raw.map(x=>x.id===p.id?next:x));
 return reviewProgramme(next,refs,now);
}
