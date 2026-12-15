/** Read operations use the scoped application snapshot, not renderer-supplied records. */
import {observedTimeline,observedTransitions,simultaneousReports,dynamicsInstrumentDraft} from '../domain/individual-dynamics.js';
import {summarizeFacets,facetInstrumentDraft} from '../domain/facet-measurement.js';
import {inspectQuestion,RESEARCH_QUESTIONS} from '../domain/hypotheses.js';
import {researchSummary} from '../domain/personal-research.js';
import {auditPersonalData,validationReport,evidenceOverview,CONSTRUCT_REGISTRY} from '../domain/validation.js';
import {summarizeObservations} from '../domain/context-model.js';
import {evaluateRelation,functionalModelDefinition} from '../domain/functional-model.js';
import {buildFunctionalOverview} from '../domain/functional-overview.js';
import {competingExplanationDefinition,inspectCompetingExplanations} from '../domain/competing-explanations.js';
import {physiologyDefinition} from '../domain/physiological-regulation.js';
import {endocrineDefinition} from '../domain/endocrine-lifespan.js';
import {cognitiveDefinition,cognitivePerformance} from '../domain/cognitive-processes.js';
import {responseDefinition} from '../domain/response-speed.js';
import {patternDefinition} from '../domain/pattern-recognition.js';
import {learningDefinition} from '../domain/paired-associate-learning.js';
import {buildPortablePersonModel} from '../domain/portable-person-model.js';
import {preTaskOptions} from '../domain/pre-task-context.js';
import {evaluatePersonalModels,personalLearningDefinition} from '../domain/personal-model-learning.js';
import {designOptions,reviewObservationPlan,observationDesignDefinition} from '../domain/personal-research-design.js';
import {createProtocolDraft,ITEM_DICTIONARY,STUDY_PROTOCOLS,verifyItemDictionary} from '../domain/research-protocol.js';
import {createItemReviewReport,ITEM_REVIEWS,REVIEW_METHOD,reviewSummary,compareInstrumentSource} from '../domain/item-review.js';
import {legacyProfileProjection,legacyReadModel} from '../domain/legacy-profile-projection.js';
import {stats,contexts} from '../data.js';
import {validateContractInput} from './record-commands.js';
const str={type:'string'};
const arrayResults=new Set(['observation.records','experience.records','research.records','observation.series','research.review-plans','assessment.history']);
const publicDefinitions=new Set(['research.catalog','evidence.catalog']);
const query=(id,label,keys=[],required=keys,confirmation=false)=>({id,version:'1.0.0',kind:'query',label,description:label,input:{type:'object',additionalProperties:false,properties:Object.fromEntries(keys.map(k=>[k,k==='confirmed'?{const:true}:str])),required},output:arrayResults.has(id)?{type:'array',items:{type:'object'},description:'Scoped semantic records'}:{type:'object',description:'Scoped semantic result'},interaction:{sideEffects:false,requiresConfirmation:confirmation},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:!publicDefinitions.has(id)},errors:['no_active_profile','invalid_input']});
export const ANALYSIS_QUERIES=Object.freeze([
 query('research.catalog','Focused research question definitions'),
 query('evidence.catalog','Research methods and evidence definitions'),
 query('profile.projection','Explore legacy profile projection',['compareContext','visualContext']),
 query('observation.records','List saved momentary observations',['contextId']),
 query('experience.records','List saved recent experiences',['topicId','contextId']),
 query('research.records','List saved focused reports',['questionId']),
 query('observation.series','Recorded timeline',['fieldId','contextId']),
 query('observation.transitions','Recorded transitions',['fieldId','contextId']),
 query('observation.coincidence','Same-moment responses',['first','second','contextId']),
 query('experience.summary','Reported facet distribution',['topicId','contextId']),
 query('research.inspect','Candidate mechanism inspection',['questionId']),
 query('research.summary','Focused observation summary',['questionId','factor']),
 query('research.design-options','Observed comparison coverage',['relationId']),
 query('research.review-plans','Review saved plans'),
 query('cognition.catalog','Describe cognitive processes and available protocols'),
 query('cognition.performance','Inspect protocol-specific cognitive performance',['processId']),
 query('cognition.pre-task-options','List recent observations available for explicit linking'),
 query('model.overview','Read functional evidence overview',['contextId','topicId']),
 query('model.explanations','Inspect competing explanations',['relationId','contextId']),
 query('model.evaluate','Evaluate candidate relationship',['relationId','contextId']),
 query('model.learn','Compare personal prediction models',['relationId','contextId']),
 query('evidence.audit','Audit observation provenance'),
 query('assessment.history','Repeated contextual observations',['contextId']),
 query('export.definition','Export instrument or method definition',['definitionId']),
 query('export.summary','Export exploratory profile summary'),
 query('export.portable-preview','Preview data-minimized portable person model',['mode']),
 query('export.portable','Prepare data-minimized portable person model',['mode','confirmed'],['mode','confirmed'],true),
 query('export.raw','Prepare sensitive raw records',['confirmed'],['confirmed'],true),
]);
const clone=v=>JSON.parse(JSON.stringify(v));
const definitions={pairedLearning:learningDefinition,pattern:patternDefinition,response:responseDefinition,cognition:cognitiveDefinition,endocrine:endocrineDefinition,physiology:physiologyDefinition,explanations:competingExplanationDefinition,moment:dynamicsInstrumentDraft,facet:facetInstrumentDraft,functional:functionalModelDefinition,learning:personalLearningDefinition,design:observationDesignDefinition,protocol:createProtocolDraft,itemReview:createItemReviewReport};
export function executeAnalysisQuery({state,capabilityId,input,clock}){
 const c=ANALYSIS_QUERIES.find(q=>q.id===capabilityId);if(!c)throw RangeError('Unknown analysis query');
 validateContractInput(c,input);
 if(!state?.profileId||state.assessmentProfile?.id!==state.profileId)throw Error('No active profile scope');
 const p=state.assessmentProfile, moments=state.moments||[], focused=state.focused||[], experiences=state.experiences||[], plans=state.plans||[];
 const sourceMoments=Array.isArray(state.rawProfile?.dynamicMoments)?state.rawProfile.dynamicMoments:moments;
 switch(capabilityId){
  case 'cognition.catalog':return cognitiveDefinition();
  case 'cognition.performance':return cognitivePerformance(state,input);
  case 'cognition.pre-task-options':return preTaskOptions(state,clock());
  case 'model.overview':return buildFunctionalOverview(state,input);
  case 'research.catalog':return {questions:RESEARCH_QUESTIONS};
  case 'evidence.catalog':return {validationEvidence:evidenceOverview(),validationConstructs:CONSTRUCT_REGISTRY.length,researchProtocolStudies:STUDY_PROTOCOLS,researchItemAudit:verifyItemDictionary(ITEM_DICTIONARY),itemReviews:ITEM_REVIEWS,itemReviewMethod:REVIEW_METHOD,itemReviewSummary:reviewSummary(),itemArchiveComparison:compareInstrumentSource()};
  case 'profile.projection':if(!contexts.some(c=>c.id===input.compareContext)||!contexts.some(c=>c.id===input.visualContext))throw RangeError('Unknown context');return legacyReadModel(p,input.compareContext,input.visualContext);
  case 'observation.records':return clone(moments.filter(m=>input.contextId==='all'||m.contextId===input.contextId).slice().sort((x,y)=>y.recordedAt.localeCompare(x.recordedAt)));
  case 'experience.records':return clone(experiences.filter(m=>m.topicId===input.topicId&&(input.contextId==='all'||m.contextId===input.contextId)).slice().sort((x,y)=>y.occasionDate.localeCompare(x.occasionDate)||Date.parse(y.recordedAt)-Date.parse(x.recordedAt)));
  case 'research.records':return clone(focused.filter(m=>m.questionId===input.questionId).slice().sort((x,y)=>y.recordedAt.localeCompare(x.recordedAt)));
  case 'observation.series':return observedTimeline(moments,input);
  case 'observation.transitions':return observedTransitions(moments,input);
  case 'observation.coincidence':return simultaneousReports(moments,input);
  case 'experience.summary':return summarizeFacets(experiences,input);
  case 'research.inspect':return inspectQuestion(input.questionId,p.observations,p.contextSessions);
  case 'research.summary':return researchSummary(focused,input);
  case 'research.design-options':return designOptions(sourceMoments,input.relationId);
  case 'research.review-plans':return plans.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(plan=>{try{return {plan:clone(plan),result:reviewObservationPlan(plan,sourceMoments,{now:clock()}),error:''}}catch(e){return {plan:clone(plan),result:null,error:e.message}}});
  case 'model.explanations':return inspectCompetingExplanations(sourceMoments,input);
  case 'model.evaluate':return evaluateRelation(sourceMoments,input);
  case 'model.learn':return evaluatePersonalModels(sourceMoments,input);
  case 'evidence.audit':return auditPersonalData({observations:p.observations,researchSessions:focused});
  case 'assessment.history':return stats.map(stat=>({stat,...summarizeObservations(p.observations,{constructId:stat.id,contextId:input.contextId})})).filter(x=>x.count>1);
  case 'export.definition':{
   if(input.definitionId==='validation')return validationReport({observations:p.observations,researchSessions:focused});
   if(!Object.hasOwn(definitions,input.definitionId))throw RangeError('Unknown definition');
   return definitions[input.definitionId]();
  }
  case 'export.raw':{const raw=state.rawProfile||{};return clone({schemaVersion:1,profileId:state.profileId,observations:raw.observations??p.observations,contextSessions:raw.contextSessions??p.contextSessions,assessmentAdministrations:raw.assessmentAdministrations??[],researchSessions:raw.researchSessions??focused,facetSessions:raw.facetSessions??experiences,dynamicMoments:raw.dynamicMoments??moments,observationPlans:raw.observationPlans??plans,memoryGardenRecords:Object.hasOwn(raw,'memoryGardenRecords')?raw.memoryGardenRecords:state.memoryGardenRecords??[],recallRecords:raw.recallRecords??state.recallRecords??[],responseRecords:raw.responseRecords??state.responseRecords??[],patternRecords:raw.patternRecords??state.patternRecords??[],learningRecords:raw.learningRecords??state.learningRecords??[],longitudinalProgrammes:raw.longitudinalProgrammes??state.longitudinalProgrammes??[],anchorExposureStarts:Object.hasOwn(raw,'anchorExposureStarts')?raw.anchorExposureStarts:state.anchorExposureStarts??[],inquiryRecords:raw.inquiryRecords??state.inquiryRecords??[],explorationRecords:raw.explorationRecords??state.explorationRecords??[],physiologyRecords:raw.physiologyRecords??state.physiologyRecords??[],endocrineRecords:raw.endocrineRecords??state.endocrineRecords??[]});}
  case 'export.portable-preview':
  case 'export.portable':return buildPortablePersonModel(state,input);
  case 'export.summary':{
   const v=legacyProfileProjection(p);
   return {$schema:'https://example.org/neuroprofile/schema/0.1/profile.json',schemaVersion:'0.1.0',createdDate:clock().slice(0,10),locale:'en',displayName:p.name||null,
    profile:{scores:stats.map(stat=>({construct:stat.id,category:stat.group==='fit'?'preference':'trait_self_report',value:p.scores[stat.id],scale:{min:0,max:100},evidence:v.scoreEvidence(stat.id).origin,percentile:null})),
    contexts:contexts.filter(c=>c.id!=='self').map(c=>({id:'context.'+c.id,measured:v.isContextComplete(c.id),scores:stats.filter(stat=>p.contextScores[c.id]?.[stat.id]!==undefined).map(stat=>({construct:stat.id,category:'context_expression',value:v.contextualScore(stat.id,c.id),evidence:v.scoreEvidence(stat.id,c.id).origin}))})),
    contextIntake:clone(p.contextIntake),contextSetupCompleted:Boolean(p.contextSetupCompleted),acrossContextBaseline:stats.map(stat=>({construct:stat.id,value:v.acrossContextScore(stat.id),scale:{min:0,max:100}})).filter(x=>x.value!==null),contextWeights:clone(p.contextWeights),
    interpretations:v.interpretationPatterns.map(pattern=>({id:pattern.id,title:pattern.title,evidence:pattern.evidence,constructs:pattern.stats,strength:pattern.strength,challenge:pattern.challenge,causalClaim:false}))},
    provenance:{applicationVersion:'0.1.0',constructRegistry:'0.1.0'},privacy:{rawResponsesIncluded:false,rawWearableIncluded:false,locationIncluded:false,exactTimestampsIncluded:false},limitations:{diagnostic:false}};
  }
  default:throw RangeError('Unknown analysis query');
 }
}
