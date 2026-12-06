/** V23: participant-led appraisal and retrospective condition contrasts.
 * Never equate desired change, cost or a reported contrast with a deficit or causal effect.
 */
import {TOPICS,responseFor,RESPONSES} from './functional-inquiry.js';
import {CANDIDATE_RELATIONS} from './functional-model.js';
export const EXPLORATION_VERSION='personal-context-exploration.1';
const options=rows=>Object.freeze(rows.map(([id,label])=>Object.freeze({id,label})));
export const APPRAISALS=options([['valuable','Valuable to me'],['neutral','Neither especially valuable nor unwanted'],['unwanted','Unwanted in this setting'],['mixed','Both valuable and unwanted'],['depends','Depends on the circumstances'],['uncertain','Not sure'],['not_applicable','Not applicable'],['declined','Prefer not to answer']]);
export const GOALS=options([['keep','Keep or support what works'],['understand','Understand it better'],['conditions','Explore changes to the circumstances or support'],['strategy','Explore a different strategy'],['experience','Explore changing the experience itself'],['none','No change or investigation needed'],['undecided','Not deciding now'],['declined','Prefer not to answer']]);
const contrast=(id,topicId,label,outcome,conditionA,conditionB,relations=[])=>Object.freeze({id,topicId,label,outcome,conditions:Object.freeze([{id:'a',label:conditionA},{id:'b',label:conditionB}].map(Object.freeze)),relations:Object.freeze(relations)});
export const CONTRASTS=Object.freeze([
 contrast('starting-interest.v1','starting','Interest and starting','I began at the time I intended.','When the activity was personally interesting','When the activity was of little personal interest',['motivation-effort']),
 contrast('focus-interest.v1','focus','Interest and sustained attention','I stayed with the activity for as long as I intended.','When the activity was personally interesting','When the activity was of little personal interest',['motivation-effort']),
 contrast('switching-cues.v1','switching','External cues and resuming a task','I resumed the original activity without needing to reconstruct its thread.','When a useful note or cue was available','When no useful note or cue was available'),
 contrast('filtering-speech.v1','filtering','Background speech and intended attention','I continued my intended activity without being interrupted by background input.','When audible background speech was present','When audible background speech was absent',['sensory-fatigue']),
 contrast('structure-clarity.v1','structure','Clarity and mental effort','Proceeding with the activity required substantial mental effort.','When the next steps were clear','When the next steps were unclear',['motivation-effort']),
 contrast('change-notice.v1','change','Advance notice and adjustment','Adjusting my actions to a changed plan required substantial mental effort.','When I had advance notice of the change','When the change occurred without advance notice',['effort-energy']),
 contrast('sociability-size.v1','sociability','Group size and usable energy','I had less usable energy after spending time with people I enjoyed being with.','When spending time with one other person','When spending time in a group of four or more people',['effort-energy']),
 contrast('recovery-demand.v1','recovery','Demand type and recovery','A break after the activity was followed by a return of usable energy.','After demanding solitary thinking','After demanding social interaction',['effort-energy','sensory-fatigue']),
]);
const TOPIC_RELATIONS=Object.freeze({focus:['effort-energy','motivation-effort'],starting:['motivation-effort','pressure-stress'],sociability:['effort-energy','sensory-fatigue'],sensitivity:['sensory-fatigue'],filtering:['sensory-fatigue'],structure:['pressure-stress','motivation-effort'],change:['pressure-stress','effort-energy'],recovery:['effort-energy','sensory-fatigue'],persistence:['effort-energy','motivation-effort'],planning:['pressure-stress'],curiosity:['motivation-effort'],purpose:['motivation-effort'],finishing:['motivation-effort']});
export const EXPLORATION_CONTEXTS=Object.freeze(['self','work','learning','home','friends','partner','holiday']);
const opt=(values,id)=>values.find(v=>v.id===id);
export function explorationCatalog(){return {version:EXPLORATION_VERSION,referencePeriod:'last_four_weeks',topics:TOPICS.map(({id,label})=>({id,label})),appraisals:APPRAISALS,goals:GOALS,contrasts:CONTRASTS,responses:RESPONSES,status:'unvalidated_exploratory',instruction:'Think about the last four weeks in the selected setting. Report your experience with ordinary strategies and support. Do not create or change circumstances for this questionnaire.'}}
function exactKeys(v,keys){return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k))}
export function isExplorationRecord(r){
 if(!r||typeof r.id!=='string'||!r.id||r.version!==EXPLORATION_VERSION||r.referencePeriod!=='last_four_weeks'||r.consent!==true||!EXPLORATION_CONTEXTS.includes(r.contextId)||!TOPICS.some(t=>t.id===r.topicId)||!opt(APPRAISALS,r.appraisal)||!opt(GOALS,r.goal)||!Number.isFinite(Date.parse(r.recordedAt)))return false;
 if(r.contrast===null)return true;
 return exactKeys(r.contrast,['id','a','b'])&&CONTRASTS.some(c=>c.id===r.contrast.id&&c.topicId===r.topicId)&&!!responseFor(r.contrast.a)&&!!responseFor(r.contrast.b)
}
export function createExploration({contextId,topicId,appraisal,goal,contrast,consent,id,recordedAt}){
 const r={id,version:EXPLORATION_VERSION,referencePeriod:'last_four_weeks',contextId,topicId,appraisal,goal,contrast:contrast===null?null:contrast,consent,recordedAt};
 if(!isExplorationRecord(r))throw Error('Choose valid appraisal, intention and both contrast responses, or omit the contrast');
 return JSON.parse(JSON.stringify(r))
}
export function loadExplorationRecords(profile){const seen=new Set();return Array.isArray(profile?.explorationRecords)?profile.explorationRecords.filter(r=>isExplorationRecord(r)&&!seen.has(r.id)&&seen.add(r.id)):[]}
export function describeExploration(r){
 const topic=TOPICS.find(t=>t.id===r.topicId),c=CONTRASTS.find(c=>c.id===r.contrast?.id);
 const relations=[...new Set([...(TOPIC_RELATIONS[r.topicId]||[]),...(c?.relations||[])])];
 return {...r,topicLabel:topic.label,appraisalLabel:opt(APPRAISALS,r.appraisal).label,goalLabel:opt(GOALS,r.goal).label,comparison:c?{id:c.id,label:c.label,outcome:c.outcome,conditions:c.conditions.map(x=>({id:x.id,label:x.label,responseId:r.contrast[x.id],responseLabel:responseFor(r.contrast[x.id]).label,responseKind:responseFor(r.contrast[x.id]).kind})),status:'retrospective_unmatched_reports',causalClaim:false}:null,relatedQuestions:relations.map(id=>CANDIDATE_RELATIONS.find(q=>q.id===id)).filter(Boolean).map(({id,title})=>({id,title,status:'untested'})),evidence:'personal_appraisal_and_retrospective_report',causalClaim:false}
}
export function explorationEvidence(records,{contextId='all',relationId='all'}={}){
 if(!(contextId==='all'||EXPLORATION_CONTEXTS.includes(contextId))||!(relationId==='all'||CANDIDATE_RELATIONS.some(r=>r.id===relationId)))throw Error('Unknown evidence filter');
 return {status:'reported_context_only',causalClaim:false,records:loadExplorationRecords({explorationRecords:records}).filter(r=>contextId==='all'||r.contextId===contextId).map(describeExploration).filter(r=>relationId==='all'||r.relatedQuestions.some(q=>q.id===relationId)).reverse()}
}
