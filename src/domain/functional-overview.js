/** Read-only evidence projection. No pooled scores, latent estimates or synthetic observations. */
import {TOPICS,loadInquiryRecords,inquiryEvidence} from './functional-inquiry.js';
import {explorationEvidence} from './personal-context-exploration.js';
import {FACET_TOPICS,CONDITION_FIELDS,CONTEXT_IDS,loadFacetSessions} from './facet-measurement.js';
import {DYNAMIC_FIELDS,loadMoments} from './individual-dynamics.js';
import {RECALL_VARIANTS,loadRecallRecords,summarizeRecall} from './sequence-recall.js';
import {recordedResponseLabel} from './pilot-response.js';
import {loadPhysiologyRecords} from './physiological-regulation.js';
import {loadResponseRecords} from './response-speed.js';
import {loadPatternRecords} from './pattern-recognition.js';
import {loadLearningRecords} from './paired-associate-learning.js';
import {loadEndocrineRecords} from './endocrine-lifespan.js';
import {CANDIDATE_RELATIONS,evaluateRelation} from './functional-model.js';
export const OVERVIEW_VERSION='functional-overview.1';
// Stable timestamp sort. By default, later appends win equal timestamps.
const recent=(rows,{newestFirst=false}={})=>(newestFirst?rows.slice():rows.slice().reverse()).sort((a,b)=>Date.parse(b.recordedAt)-Date.parse(a.recordedAt));
// Whitelist the public read model even when a historical record contains unknown fields.
const appraisalView=r=>({id:r.id,topicId:r.topicId,topicLabel:r.topicLabel,contextId:r.contextId,version:r.version,recordedAt:r.recordedAt,appraisal:r.appraisal,appraisalLabel:r.appraisalLabel,goal:r.goal,goalLabel:r.goalLabel,comparison:r.comparison,relatedQuestions:r.relatedQuestions,evidence:r.evidence,causalClaim:false});
const administrationView=a=>({renderer:a.renderer,responseMethod:a.responseMethod,...(typeof a.voice==='string'?{voice:a.voice}:{}),...(typeof a.language==='string'?{language:a.language}:{})});
const matches=contextId=>r=>contextId==='all'||r.contextId===contextId;
const counts=items=>({ordinal:items.filter(i=>i.status==='ordinal').length,variable:items.filter(i=>i.status==='variable').length,missing:items.filter(i=>i.status==='missing').length,notAdministered:items.filter(i=>i.status==='not_administered').length});
const latestBy=(rows,key)=>{const seen=new Set();return recent(rows).filter(r=>!seen.has(key(r))&&seen.add(key(r)))};
export function buildFunctionalOverview(state,{contextId='all',topicId='focus'}={}){
 if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw Error('Unknown setting');
 const topic=TOPICS.find(t=>t.id===topicId);if(!topic)throw Error('Unknown functional topic');
 const inSetting=matches(contextId);
 const inquiryRecords=loadInquiryRecords({inquiryRecords:state.inquiryRecords}).filter(inSetting);
 const inquiry=inquiryEvidence(inquiryRecords,{contextId,relationId:'all'});
 const explorations=explorationEvidence(state.explorationRecords,{contextId,relationId:'all'}).records;
 const facets=loadFacetSessions({facetSessions:state.experiences}).filter(inSetting);
 const moments=loadMoments({dynamicMoments:state.moments}).filter(inSetting);
 const recall=loadRecallRecords({recallRecords:state.recallRecords});
 const rawMoments=Array.isArray(state.rawProfile?.dynamicMoments)?state.rawProfile.dynamicMoments:state.moments||[];
 const topicRows=TOPICS.map(t=>{const items=inquiry.groups.flatMap(g=>g.items.filter(i=>i.topicId===t.id));return {id:t.id,label:t.label,inquirySettings:inquiry.groups.length,...counts(items),appraisals:explorations.filter(r=>r.topicId===t.id).length,occasions:facets.filter(r=>r.constructId===t.id).length,unassignedTaskAttempts:t.id==='memory'?recall.length:0}});
 // explorationEvidence returns reverse append order.
 const topicAppraisals=recent(explorations.filter(r=>r.topicId===topicId),{newestFirst:true});
 const topicFacets=recent(facets.filter(r=>r.constructId===topicId));
 const selected={
  id:topicId,label:topic.label,
  inquiry:inquiry.groups.map(g=>({id:g.id,contextId:g.contextId,recordedAt:g.recordedAt,version:g.version,items:g.items.filter(i=>i.topicId===topicId)})),
  appraisalCount:topicAppraisals.length,appraisals:topicAppraisals.slice(0,4).map(appraisalView),
  occasionCount:topicFacets.length,occasions:topicFacets.slice(0,4).map(r=>{const t=FACET_TOPICS.find(t=>t.id===r.topicId);return {id:r.id,contextId:r.contextId,occasionDate:r.occasionDate,recordedAt:r.recordedAt,instrumentVersion:r.instrumentVersion,label:t.label,responses:r.responses.map(a=>{const i=t.items.find(i=>i.id===a.itemId);return {id:a.itemId,label:i.label,question:i.question,kind:a.responseKind,responseId:a.responseId,responseLabel:recordedResponseLabel(i.options,a.responseId)}}),conditions:CONDITION_FIELDS.map(f=>({id:f.id,label:f.label,value:r.conditions[f.id]??'unknown'}))}}),
  taskProtocols:topicId==='memory'&&contextId==='all'?RECALL_VARIANTS.map(v=>{const rows=recent(recall.filter(r=>r.variantId===v.id));const r=rows[0];return {id:v.id,label:v.label,responseOrder:v.responseOrder,modality:v.modality,count:rows.length,latest:r?{id:r.id,recordedAt:r.recordedAt,version:r.version,effort:r.effort,administration:administrationView(r.administration),summary:summarizeRecall(r.trials)}:null}}):[],
 };
 return {version:OVERVIEW_VERSION,status:'descriptive_evidence_overview',causalClaim:false,contextId,topicId,
  contextIds:['all',...CONTEXT_IDS],coverage:{inquiries:inquiryRecords.length,inquirySettings:inquiry.groups.length,explorations:explorations.length,occasions:facets.length,moments:moments.length,physiology:loadPhysiologyRecords({physiologyRecords:state.physiologyRecords}).filter(inSetting).length,unassignedTaskAttempts:recall.length+loadResponseRecords({responseRecords:state.responseRecords}).length+loadPatternRecords({patternRecords:state.patternRecords}).length+loadLearningRecords({learningRecords:state.learningRecords}).length,unassignedEndocrineReports:loadEndocrineRecords({endocrineRecords:state.endocrineRecords}).length},
  topics:topicRows,selected,
  recentMoments:latestBy(moments,r=>r.contextId).map(r=>({id:r.id,contextId:r.contextId,recordedAt:r.recordedAt,activity:r.activity,instrumentVersion:r.instrumentVersion,responses:r.responses.map(a=>{const f=DYNAMIC_FIELDS.find(f=>f.id===a.fieldId);return {fieldId:f.id,label:f.label,kind:a.kind,responseId:a.responseId,responseLabel:recordedResponseLabel(f.options,a.responseId)}})})),
  questions:CANDIDATE_RELATIONS.map(r=>{const e=evaluateRelation(rawMoments,{relationId:r.id,contextId});return {id:r.id,title:r.title,prediction:r.prediction,hypothesisStatus:e.hypothesisStatus,usableEpisodes:e.usableEpisodes,displayableStrata:e.displayableStrata,status:e.status,causalClaim:false}}),
  limits:['The newest completed inquiry in each setting is shown, including missing and unasked items; earlier records remain in the private raw export.','Counts describe records or responses, not quality, severity or completeness of a person.','Recalled occasions, momentary states, appraisals and task performance are different evidence types.','Task attempts lack a real-life setting; they are not assigned to a setting.','Candidate relationships remain untested. Descriptive coverage does not demonstrate a mechanism or causal effect.','Legacy map and focused research reports remain in their original views; no translation into the new questionnaire is attempted.']
 }
}
