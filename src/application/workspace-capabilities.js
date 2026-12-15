import {MEMORY_SESSION_OPERATIONS,createMemoryGardenController} from './memory-garden-session.js';
import {GAME_OPERATIONS,executeGame} from './assessment-games.js';
import {DAILY_OPERATIONS,executeDaily} from './daily-activities.js';
/** V13: local application capability contracts. No Vue, browser API or layout dependency. */
import { DYNAMIC_FIELDS, ACTIVITY_OPTIONS, createMoment, appendMoment, loadMoments, observedTimeline } from '../domain/individual-dynamics.js';
import { recordedResponseLabel } from '../domain/pilot-response.js';
import { FACET_TOPICS, loadFacetSessions } from '../domain/facet-measurement.js';
import { loadObservationPlans } from '../domain/personal-research-design.js';
import { CANDIDATE_RELATIONS } from '../domain/functional-model.js';
import { RECORD_COMMANDS, ASSESSMENT_QUERY, executeRecordCommand, describeAssessment, validateContractInput } from './record-commands.js';
import {ANALYSIS_QUERIES,executeAnalysisQuery} from './analysis-queries.js';
import {legacyProfileProjection} from '../domain/legacy-profile-projection.js';
import {PROFILE_OPERATIONS,executeProfileOperation} from './profile-operations.js';
import {SESSION_OPERATIONS,createAssessmentSessionController} from './assessment-session.js';
import {RECALL_OPERATIONS,createRecallController} from './recall-session.js';
import {RESPONSE_OPERATIONS,createResponseController} from './response-session.js';
import {PATTERN_OPERATIONS,createPatternController} from './pattern-session.js';
import {PATTERN_TRANSFER_OPERATIONS,createPatternTransferController} from './pattern-transfer-session.js';
import {LONGITUDINAL_OPERATIONS,executeLongitudinal} from './longitudinal-operations.js';
import {LEARNING_OPERATIONS,createLearningController} from './learning-session.js';
import {loadLearningRecords} from '../domain/paired-associate-learning.js';
import {loadResponseRecords} from '../domain/response-speed.js';
import {loadPatternRecords} from '../domain/pattern-recognition.js';
import {INQUIRY_OPERATIONS,createInquiryController} from './inquiry-session.js';
import {loadInquiryRecords} from '../domain/functional-inquiry.js';
import {loadExplorationRecords} from '../domain/personal-context-exploration.js';
import {loadRecallRecords} from '../domain/sequence-recall.js';
import {EXPLORATION_OPERATIONS,executeExploration} from './exploration-operations.js';
import {PHYSIOLOGY_OPERATIONS,executePhysiology} from './physiology-operations.js';
import {ENDOCRINE_OPERATIONS,executeEndocrine} from './endocrine-operations.js';
import {MAGNET_OPERATIONS,executeMagnet} from './magnet-workshop.js';
import {contextIntakeFields} from '../data.js';
import {availableContextsFor,validateContextIntake} from './profile-lifecycle.js';
export const CAPABILITY_VERSION='1.0.0';
const query=(id,label,description,output)=>({id,version:CAPABILITY_VERSION,label,description,kind:'query',input:{type:'object',additionalProperties:false},output,interaction:{sideEffects:false,requiresConfirmation:false},authorization:{subject:'active_local_profile'},privacy:{localOnly:true}});
const objectOutput=description=>({type:'object',description});
export const CAPABILITIES=Object.freeze([
 query('observation.instrument','Momentary instrument definition','Describe available contexts, activity options and exact response fields.',objectOutput('Momentary instrument definition and available settings.')),
 query('profile.context-setup','Context setup definition','Describe broad context inputs and the currently saved choices.',objectOutput('Context field definitions and current choices.')),
 {...query('profile.preview-contexts','Preview context applicability','Determine applicable settings from unsaved context choices without persisting them.',objectOutput('Available settings and count.')),input:{type:'object',additionalProperties:false,properties:{intake:{type:'object'}},required:['intake']}},
 query('workspace.summary','Observation coverage','Retrieve counts of available observations, not validity or personal performance.',objectOutput('General response coverage and counts by instrument.')),
 query('observation.latest','Latest recorded moment','Retrieve the latest valid momentary self-report, not an inferred current state.',objectOutput('Latest reported moment or null; no notes.')),
 query('observation.timeline','Recent energy reports','Retrieve recent actual energy observations including missing responses.',objectOutput('Up to 12 recorded points, ordered by time; no interpolation.')),
 query('experience.recent','Recent experiences','Retrieve recent multidimensional reports, retaining distinct facets.',objectOutput('Up to three recorded experiences and their verbal answers; no notes.')),
 query('model.questions','Candidate relationships','Retrieve conceptual candidate questions, not established mechanisms.',objectOutput('Untested relationship definitions.')),
 query('research.plans','Observation plans','Retrieve local observation plan status without private reasons or outcome conclusions.',objectOutput('Counts and up to three recent plans.')),
 {id:'observation.record-moment',version:CAPABILITY_VERSION,label:'Record a current moment',description:'Save a voluntary present-state self-report in the active local profile. Omitted answers remain unanswered.',kind:'command',
  input:{type:'object',required:['contextId','answers','consent'],additionalProperties:false,properties:{contextId:{type:'string',description:'An available setting in the active profile'},activity:{type:'string',enum:[...ACTIVITY_OPTIONS]},answers:{type:'object',additionalProperties:false,properties:Object.fromEntries(DYNAMIC_FIELDS.map(f=>[f.id,{type:'string',enum:f.options.map(o=>o.id)}]))},note:{type:'string',maxLength:1000},consent:{const:true}}},
  output:{type:'object',description:'Saved observation ID and device UTC timestamp.'},interaction:{sideEffects:true,requiresConfirmation:true,confirmation:'Explicit affirmative consent to local recording',previewSupported:false},authorization:{subject:'active_local_profile'},lifecycle:{asynchronous:false,idempotencySupported:false},privacy:{localOnly:true},errors:['no_active_profile','invalid_input','storage_failed']},
 ...MEMORY_SESSION_OPERATIONS,...GAME_OPERATIONS,...DAILY_OPERATIONS,...RECORD_COMMANDS, ASSESSMENT_QUERY,...ANALYSIS_QUERIES,...PROFILE_OPERATIONS,...SESSION_OPERATIONS,...RECALL_OPERATIONS,...RESPONSE_OPERATIONS,...PATTERN_OPERATIONS,...PATTERN_TRANSFER_OPERATIONS,...LEARNING_OPERATIONS,...LONGITUDINAL_OPERATIONS,...INQUIRY_OPERATIONS,...EXPLORATION_OPERATIONS,...PHYSIOLOGY_OPERATIONS,...ENDOCRINE_OPERATIONS,...MAGNET_OPERATIONS,
]);
const asList=value=>Array.isArray(value)?value:[];
const fields=()=>DYNAMIC_FIELDS.map(f=>({id:f.id,label:f.label,question:f.question,kind:f.kind,options:f.options.map(o=>({...o}))}));
const sortRecent=records=>records.slice().sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt)||a.id.localeCompare(b.id));
function responseView(moment){
 return {recordedAt:moment.recordedAt,contextId:moment.contextId,activity:moment.activity,responses:moment.responses.map(r=>{
  const field=DYNAMIC_FIELDS.find(f=>f.id===r.fieldId);
  return {fieldId:r.fieldId,fieldLabel:field.label,kind:r.kind,label:recordedResponseLabel(field.options,r.responseId)};
 })};
}
/** A caller receives a scoped, local port, not a database or arbitrary profile selector.
 * The application adapter owns profile isolation and durable persistence.
 */
export function createWorkspaceCapabilities({readActive,persistMoments,commitProfilePatch,readCollection,commitCollection,newProfileId,clock=()=>new Date().toISOString()}){
 if(typeof readActive!=='function'||typeof persistMoments!=='function'||typeof clock!=='function')throw TypeError('Capability ports required');
 const garden=createMemoryGardenController();
 const sessions=createAssessmentSessionController();
 const recall=createRecallController();
 const response=createResponseController();
 const pattern=createPatternController();
 const patternTransfer=createPatternTransferController();
 const learning=createLearningController();
 const inquiry=createInquiryController();
 function run(capabilityId,input={}){
  const contract=CAPABILITIES.find(c=>c.id===capabilityId);
  if(!contract)throw RangeError('Unknown capability');
  if(!input||typeof input!=='object'||Array.isArray(input))throw TypeError('Input must be an object');
  if(PROFILE_OPERATIONS.some(c=>c.id===capabilityId)){
   const previous=typeof readCollection==='function'?readCollection()?.activeProfileId:null;
   const result=executeProfileOperation({capabilityId,input,readCollection,commitCollection,newProfileId,clock});
   if(result.activeProfileId!==previous||capabilityId==='profiles.reset'){sessions.invalidate();recall.invalidate();inquiry.invalidate();response.invalidate();pattern.invalidate();patternTransfer.invalidate();learning.invalidate();garden.invalidate();}
   return result;
  }
  const state=readActive();
  if(!state?.profileId)throw Error('No active local profile');
  if(['pattern.start','response.start','recall.start','inquiry.start','assessment.start','assessment.complete','learning.start','learning.resume','game.pattern-transfer.start'].includes(capabilityId)&&garden.hasSession())throw Error('Finish or discard the current game round first');
  if(MEMORY_SESSION_OPERATIONS.some(c=>c.id===capabilityId)){
   if(capabilityId==='memory-garden.start'&&(sessions.hasSession(state.profileId)||recall.hasSession()||inquiry.hasSession()||response.hasSession()||pattern.hasSession()||patternTransfer.hasActive()||learning.hasSession()))throw Error('Finish or discard the current activity first');
   return garden.execute({state,capabilityId,input,commit:commitProfilePatch,clock});
  }
  if(GAME_OPERATIONS.some(c=>c.id===capabilityId))return executeGame({capabilityId,input});
  if(DAILY_OPERATIONS.some(c=>c.id===capabilityId))return executeDaily({capabilityId,input,clock});
  if(PATTERN_TRANSFER_OPERATIONS.some(c=>c.id===capabilityId)){
   if(capabilityId==='game.pattern-transfer.start'&&(sessions.hasSession(state.profileId)||recall.hasSession()||inquiry.hasSession()||response.hasSession()||pattern.hasSession()||learning.hasSession()))throw Error('Finish or discard the current task first');
   return patternTransfer.execute(state.profileId,capabilityId,input);
  }
  if(patternTransfer.hasActive()&&['pattern.start','response.start','recall.start','inquiry.start','assessment.start','assessment.complete','learning.start','learning.resume'].includes(capabilityId))throw Error('Finish or discard Pattern Rule Lab first');
  const moments=loadMoments({dynamicMoments:state.moments});
  if(capabilityId==='assessment.describe')return describeAssessment(state,input);
  if(LONGITUDINAL_OPERATIONS.some(c=>c.id===capabilityId))return executeLongitudinal({state,capabilityId,input,commit:commitProfilePatch,clock});
  if(MAGNET_OPERATIONS.some(c=>c.id===capabilityId))return executeMagnet({capabilityId,input});
  if(ENDOCRINE_OPERATIONS.some(c=>c.id===capabilityId))return executeEndocrine({state,capabilityId,input,commit:commitProfilePatch,clock});
  if(PHYSIOLOGY_OPERATIONS.some(c=>c.id===capabilityId))return executePhysiology({state,capabilityId,input,commit:commitProfilePatch,clock});
  if(EXPLORATION_OPERATIONS.some(c=>c.id===capabilityId))return executeExploration({state,capabilityId,input,commit:commitProfilePatch,clock});
  if(['pattern.start','response.start','recall.start','inquiry.start','assessment.start','assessment.complete'].includes(capabilityId)&&learning.hasSession())throw Error('Finish or discard the current learning task first');
  if(LEARNING_OPERATIONS.some(c=>c.id===capabilityId)){
   if(['learning.start','learning.resume'].includes(capabilityId)&&(sessions.hasSession(state.profileId)||recall.hasSession()||inquiry.hasSession()||response.hasSession()||pattern.hasSession()))throw Error('Finish or discard the current task first');
   return learning.execute({state,capabilityId,input,commit:commitProfilePatch,clock});
  }
  if(['response.start','recall.start','inquiry.start','assessment.start','assessment.complete'].includes(capabilityId)&&pattern.hasSession())throw Error('Finish or discard the current pattern task first');
  if(PATTERN_OPERATIONS.some(c=>c.id===capabilityId)){
   if(capabilityId==='pattern.start'&&(sessions.hasSession(state.profileId)||recall.hasSession()||inquiry.hasSession()||response.hasSession()))throw Error('Finish or discard the current task first');
   return pattern.execute({state,capabilityId,input,commit:commitProfilePatch,clock});
  }
  if(['inquiry.start','recall.start','assessment.start','assessment.complete'].includes(capabilityId)&&response.hasSession())throw Error('Finish or discard the current response task first');
  if(RESPONSE_OPERATIONS.some(c=>c.id===capabilityId)){
   if(capabilityId==='response.start'&&(sessions.hasSession(state.profileId)||recall.hasSession()||inquiry.hasSession()))throw Error('Finish or discard the current task first');
   return response.execute({state,capabilityId,input,commit:commitProfilePatch,clock});
  }
  if(INQUIRY_OPERATIONS.some(c=>c.id===capabilityId)){
   if(capabilityId==='inquiry.start'&&(sessions.hasSession(state.profileId)||recall.hasSession()))throw Error('Finish or discard the current assessment first');
   return inquiry.execute({state,capabilityId,input,commit:commitProfilePatch,clock});
  }
  if(['assessment.start','assessment.complete','recall.start'].includes(capabilityId)&&inquiry.hasSession())throw Error('Finish or discard the current inquiry first');
  if(RECALL_OPERATIONS.some(c=>c.id===capabilityId)){
   if(capabilityId==='recall.start'&&sessions.hasSession(state.profileId))throw Error('Finish or discard the current questionnaire first');
   return recall.execute({state,capabilityId,input,commit:commitProfilePatch,clock});
  }
  if(capabilityId==='assessment.start'&&recall.hasSession())throw Error('Finish or discard the current recall pilot first');
  if(SESSION_OPERATIONS.some(c=>c.id===capabilityId))return sessions.execute({state,capabilityId,input,commit:commitProfilePatch,clock});
  if(capabilityId==='assessment.complete'&&sessions.hasSession(state.profileId))throw Error('Use assessment.finish for the active session');
  if(ANALYSIS_QUERIES.some(c=>c.id===capabilityId))return executeAnalysisQuery({state,capabilityId,input,clock});
  if(capabilityId==='profile.preview-contexts'){
   validateContractInput(contract,input);
   const contexts=availableContextsFor(validateContextIntake(input.intake));return {contexts,count:contexts.filter(c=>c.id!=='self').length};
  }
  if(contract.kind==='query'&&Object.keys(input).length)throw TypeError('Query takes no input');
  switch(capabilityId){
   case 'observation.instrument':return {fields:fields(),activities:[...ACTIVITY_OPTIONS],contexts:asList(state.availableContexts)};
   case 'profile.context-setup':return {fields:contextIntakeFields,intake:state.assessmentProfile?.contextIntake||{},completed:Boolean(state.assessmentProfile?.contextSetupCompleted)};
   case 'workspace.summary':{const projection=state.assessmentProfile?legacyProfileProjection(state.assessmentProfile):null;return {generalReported:projection?projection.hasGeneralEvidence:Boolean(state.generalReported),contextCount:projection?projection.measuredContexts.length:asList(state.measuredContexts).length,inquiryCount:loadInquiryRecords({inquiryRecords:state.inquiryRecords}).length,explorationCount:loadExplorationRecords({explorationRecords:state.explorationRecords}).length,memoryGardenCount:asList(state.memoryGardenRecords).length,recallCount:loadRecallRecords({recallRecords:state.recallRecords}).length,responseCount:loadResponseRecords({responseRecords:state.responseRecords}).length,patternCount:loadPatternRecords({patternRecords:state.patternRecords}).length,learningCount:loadLearningRecords({learningRecords:state.learningRecords}).length,physiologyCount:asList(state.physiologyRecords).length,endocrineCount:asList(state.endocrineRecords).length,momentCount:moments.length,experienceCount:loadFacetSessions({facetSessions:state.experiences}).length,focusedCount:asList(state.focused).length,planCount:loadObservationPlans({observationPlans:state.plans}).length,evidence:'exploratory_self_report_coverage'};}
   case 'observation.latest':{const m=sortRecent(moments)[0];return {moment:m?responseView(m):null,evidence:'momentary_self_report'};}
   case 'observation.timeline':return {fieldId:'energy',points:observedTimeline(moments,{fieldId:'energy'}).slice(-12).map(({recordedAt,contextId,activity,kind,label,responseId})=>({recordedAt,contextId,activity,kind,label,responseId})),evidence:'momentary_self_report',interpolated:false};
   case 'experience.recent':return {experiences:sortRecent(loadFacetSessions({facetSessions:state.experiences})).slice(0,3).map(s=>{
    const topic=FACET_TOPICS.find(t=>t.id===s.topicId);
    return {topicId:s.topicId,topicLabel:topic.label,contextId:s.contextId,occasionDate:s.occasionDate,recordedAt:s.recordedAt,responses:s.responses.map(r=>{
     const item=topic.items.find(i=>i.facetId===r.facetId);
     return {facetId:r.facetId,facetLabel:item.label,responseId:r.responseId,label:recordedResponseLabel(item.options,r.responseId),kind:r.responseKind};
    })};
   }),evidence:'retrospective_self_report'};
   case 'model.questions':return {questions:CANDIDATE_RELATIONS.map(r=>({id:r.id,title:r.title,prediction:r.prediction,status:'untested'})),causalClaim:false};
   case 'research.plans':{
    const now=clock(),plans=loadObservationPlans({observationPlans:state.plans}).slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const status=p=>p.status==='stopped'?'stopped':now>=p.endsAt?'ended':'collecting';
    return {asOf:now,count:plans.length,collecting:plans.filter(p=>status(p)==='collecting').length,plans:plans.slice(0,3).map(p=>({id:p.id,relationId:p.relationId,title:CANDIDATE_RELATIONS.find(r=>r.id===p.relationId)?.title||p.relationId,contextId:p.contextId,status:status(p),endsAt:p.stoppedAt||p.endsAt})),evidence:'observation_plan_status'};
   }
   case 'observation.record-moment':{
    if(Object.keys(input).some(k=>!Object.hasOwn(contract.input.properties,k)))throw TypeError('Unknown recording input');
    if(input.consent!==true)throw Error('Explicit local recording consent is required');
    if(!input.answers||typeof input.answers!=='object'||Array.isArray(input.answers))throw TypeError('Answers required');
    for(const [key,value] of Object.entries(input.answers)){
     const field=DYNAMIC_FIELDS.find(f=>f.id===key);
     if(!field||!field.options.some(o=>o.id===value))throw RangeError('Invalid response for '+key);
    }
    if(!asList(state.availableContexts).some(c=>c.id===input.contextId))throw Error('Choose an available setting');
    const moment=createMoment({contextId:input.contextId,activity:input.activity,answers:input.answers,note:input.note,consent:input.consent,recordedAt:clock()});
    // Use original collection to avoid silently discarding an existing invalid record.
    const next=appendMoment(asList(state.rawProfile?.dynamicMoments??state.moments),moment);
    persistMoments(state.profileId,next);
    return {id:moment.id,recordedAt:moment.recordedAt};
   }
   default:return executeRecordCommand({state,capabilityId,input,commit:commitProfilePatch,clock});
  }
 }
 const execute=(id,input={})=>JSON.parse(JSON.stringify(run(id,input)));
 return {execute,describe:()=>JSON.parse(JSON.stringify(CAPABILITIES)),momentInstrument:fields};
}
export function readDashboard(capabilities){
 return {summary:capabilities.execute('workspace.summary'),latest:capabilities.execute('observation.latest'),timeline:capabilities.execute('observation.timeline'),experiences:capabilities.execute('experience.recent'),questions:capabilities.execute('model.questions'),plans:capabilities.execute('research.plans')};
}
