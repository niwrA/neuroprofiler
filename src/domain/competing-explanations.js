/** V25: candidate explanations and descriptive discriminating observations.
 * Not a fitted causal graph; hypotheses may coexist and cannot be ranked here.
 */
import {CANDIDATE_RELATIONS,PAIR_POLICY,evaluateRelation,evaluateTemporalContrast} from './functional-model.js';
import {DYNAMIC_FIELDS} from './individual-dynamics.js';
export const EXPLANATION_VERSION='competing-explanations.1';
const field=id=>DYNAMIC_FIELDS.find(f=>f.id===id);
const specs=Object.freeze({
 'effort-energy':Object.freeze({reverseExpected:'lower',reverseText:'Higher starting usable energy may precede a decrease in reported mental effort more frequently than lower starting energy.',moderator:'fatigue',contextText:'Starting fatigue may contribute to both perceived effort and later energy. The observed contrast may differ across starting fatigue categories.',unmeasured:['Prior sleep and recovery','Task difficulty and meaning','Activity changes between reports']}),
 'sensory-fatigue':Object.freeze({reverseExpected:'higher',reverseText:'Higher starting fatigue may precede an increase in reported sensory load.',moderator:'effort',contextText:'Concurrent mental demands may accompany sensory load and fatigue. Starting reported effort is one available descriptor, not a measurement of all those demands.',unmeasured:['Control and preference for stimulation','Physical and social demands','Duration and type of sensory exposure']}),
 'pressure-stress':Object.freeze({reverseExpected:'higher',reverseText:'Higher starting stress may precede an increase in reported time pressure.',moderator:'effort',contextText:'Task demands may contribute to both perceived time pressure and stress. Starting effort is one available descriptor of experience, not a direct measure of those demands.',unmeasured:['Deadline resolution','Autonomy and resources','Task demands over the interval']}),
 'motivation-effort':Object.freeze({reverseExpected:'lower',reverseText:'Higher starting mental effort may precede a decrease in reported motivation.',moderator:'timePressure',contextText:'Time pressure may accompany differences in both motivation and effort; task choice and support may also matter.',unmeasured:['Task choice, clarity and skill','Personal meaning and support','Changes in intended activity']})
});
const edge=(from,to,kind)=>({from,to,kind,status:'proposed_not_established'});
const node=(id,label,time,kind)=>({id,label,time,kind});
function definition(relation){
 const s=specs[relation.id],x=field(relation.exposure),y=field(relation.outcome),z=field(s.moderator);
 const graph=(nodes,edges)=>({nodes,edges,status:'conceptual_not_fitted'});
 const startX=node('x0',x.label,'start','reported_field'),startY=node('y0',y.label,'start','reported_field');
 const endX=node('x1',x.label,'later','reported_field'),endY=node('y1',y.label,'later','reported_field'),startZ=node('z0',z.label,'start','reported_field');
 return {id:relation.id,title:relation.title,exposure:x.id,outcome:y.id,moderator:z.id,reverseExpected:s.reverseExpected,
  alternatives:[
   {id:'forward',label:'Forward temporal association',statement:relation.prediction,graph:graph([startX,endY],[edge('x0','y1','temporal_candidate')]),investigation:'Compare later outcome direction after low versus high starting exposure, holding the recorded starting outcome category, activity, setting and interval band fixed.'},
   {id:'reverse',label:'Reverse temporal association',statement:s.reverseText,graph:graph([startY,endX],[edge('y0','x1','temporal_candidate')]),investigation:'Reverse the roles of the reported fields: compare later exposure direction after low versus high starting outcome, holding the recorded starting exposure category, activity, setting and interval band fixed.'},
   {id:'context',label:'Shared conditions or context dependence',statement:s.contextText,graph:graph([startZ,startX,endY],[edge('z0','x0','possible_shared_condition'),edge('z0','y1','possible_shared_condition'),edge('x0','y1','temporal_candidate')]),investigation:'Repeat the forward descriptive comparison within exact categories of '+z.label.toLowerCase()+' at the starting check-in. This is a sensitivity view, not a confounder-adjusted estimate or test of mediation.'},
   {id:'null',label:'No reproducible association',statement:'A descriptive difference may be absent, vary across occasions, or reflect sampling and reporting variability.',graph:graph([startX,endY],[]),investigation:'Inspect the same directional counts, and look for repeatability in newly collected comparable observations. Small, equal or unavailable counts do not establish equivalence or absence.'},
  ].map(h=>({...h,status:'untested'})),unmeasured:[...s.unmeasured],
 };
}
export function competingExplanationDefinition(){
 return {version:EXPLANATION_VERSION,status:'conceptual_not_fitted',relations:CANDIDATE_RELATIONS.map(definition),pairPolicy:PAIR_POLICY,limitations:['Candidates are not mutually exclusive and are not exhaustive.','The arrows represent proposed relationships, not identified neural or causal links.','No probabilities, ranking, support score, significance test or causal effect is estimated.','Forward and reverse contrasts may use different eligible pairs and strata. They cannot be compared as competing effect sizes.','An additional starting field is not necessarily a confounder; conditioning on it can introduce bias.','Naturalistic repeated observations cannot by themselves identify causal mechanisms.']};
}
const summarize=e=>({status:e.status,eligiblePairs:e.episodeCount,usablePairs:e.usableEpisodes,displayableStrata:e.displayableStrata,excluded:e.excluded,comparisons:e.comparisons,expectedDirection:e.relation.expected,hypothesisStatus:'untested',causalClaim:false});
export function inspectCompetingExplanations(moments,{relationId,contextId}={}){
 const relation=CANDIDATE_RELATIONS.find(r=>r.id===relationId);if(!relation)throw RangeError('Unknown candidate relation');
 const d=definition(relation);
 const forward=evaluateRelation(moments,{relationId,contextId});
 const reverseRelation={...relation,id:relation.id+'.reverse.v1',exposure:relation.outcome,outcome:relation.exposure,expected:d.reverseExpected};
 const reverse=evaluateTemporalContrast(moments,{relation:reverseRelation,contextId});
 const conditioned=evaluateTemporalContrast(moments,{relation,contextId,moderatorField:d.moderator});
 const key=r=>JSON.stringify([r.startId,r.endId]),reverseKeys=new Set(reverse.observations.map(key));
 return {version:EXPLANATION_VERSION,relationId,contextId:forward.contextId,definition:d,status:'exploratory_descriptive_only',causalClaim:false,quality:forward.quality,
  alternatives:d.alternatives.map(h=>({...h,observations:h.id==='forward'?summarize(forward):h.id==='reverse'?summarize(reverse):h.id==='context'?summarize(conditioned):null})),
  coverage:{forward:forward.usableEpisodes,reverse:reverse.usableEpisodes,shared:forward.observations.filter(r=>reverseKeys.has(key(r))).length,conditioned:conditioned.usableEpisodes,missingModerator:conditioned.excluded.missingModerator},
  nextSteps:[
   {id:'naturalistic',label:'Observe ordinary variation',description:'If you want to explore this question, record voluntary check-ins before and after naturally occurring activities. Report both fields and the additional starting field where relevant. Do not deliberately induce stress, fatigue, or unwanted sensory exposure.'},
   {id:'additional-context',label:'Notice what the current instrument cannot distinguish',description:'Consider the unmeasured conditions listed here. A report of one of them is not yet a controlled test; the current momentary instrument does not measure them explicitly.'},
   {id:'repeat',label:'Inspect repeatability rather than choose a winner',description:'Use a prospective observation plan if helpful. The existing plans cover the original forward relationship only; no reverse or context-specific plan is automatically created.'}
  ],limitations:competingExplanationDefinition().limitations};
}
