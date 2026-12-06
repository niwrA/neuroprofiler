/** V12: prospective observational plans, not interventions or formal preregistration. */
import { CANDIDATE_RELATIONS, PAIR_POLICY, evaluateRelation, FUNCTIONAL_MODEL_VERSION } from './functional-model.js';
import { DYNAMIC_FIELDS, DYNAMICS_INSTRUMENT_VERSION, ACTIVITY_OPTIONS } from './individual-dynamics.js';
import { CONTEXT_IDS } from './facet-measurement.js';
export const DESIGN_VERSION='personal-observation-design-v12.1';
export const PLAN_SCHEMA_VERSION=1;
export const PLAN_INTERVALS=Object.freeze(['15–60 min','>60–180 min']);
const iso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const id=()=>globalThis.crypto?.randomUUID?.()||'plan-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const relationById=id=>CANDIDATE_RELATIONS.find(r=>r.id===id);
const responseLabels=field=>DYNAMIC_FIELDS.find(f=>f.id===field).options.filter(o=>o.id.startsWith('level_'));
export function designOptions(moments,relationId){
 const result=evaluateRelation(moments,{relationId});
 return {relation:result.relation,usablePairs:result.usableEpisodes,displayableStrata:result.displayableStrata,
   observedStrata:result.comparisons.map(s=>({contextId:s.contextId,activity:s.initialActivity,baseline:s.baselineOutcome,baselineLabel:s.baselineLabel,intervalBand:s.intervalBand,low:s.low.total,high:s.high.total})),
   baselineOptions:responseLabels(result.relation.outcome),
   note:'These are observed coverage gaps, not evidence that a particular experience needs changing. Select a naturally occurring situation only if it interests you.'};
}
export function createObservationPlan({relationId,contextId,activity,baseline,intervalBand,durationDays=7,reason='',consent,createdAt=new Date().toISOString(),planId=id()}={}){
 const relation=relationById(relationId);
 if(!relation)throw RangeError('Choose a known research question');
 if(!CONTEXT_IDS.includes(contextId))throw RangeError('Choose a setting');
 if(!ACTIVITY_OPTIONS.includes(activity)||activity==='unknown')throw RangeError('Choose a known starting activity');
 if(!responseLabels(relation.outcome).some(o=>o.id===baseline))throw RangeError('Choose a starting outcome category');
 if(!PLAN_INTERVALS.includes(intervalBand))throw RangeError('Choose an interval band');
 if(!Number.isInteger(durationDays)||durationDays<1||durationDays>28)throw RangeError('Choose a period of 1–28 days');
 if(typeof reason!=='string'||reason.length>500)throw RangeError('Reason must be at most 500 characters');
 if(!iso(createdAt)||typeof planId!=='string'||!planId.trim())throw TypeError('Invalid plan timestamp or identifier');
 if(consent!==true)throw Error('Explicit consent to save the plan is required');
 return {id:planId,schemaVersion:PLAN_SCHEMA_VERSION,designVersion:DESIGN_VERSION,functionalModelVersion:FUNCTIONAL_MODEL_VERSION,instrumentVersion:DYNAMICS_INSTRUMENT_VERSION,
   relationId,contextId,activity,baseline,intervalBand,durationDays,reason:reason.trim(),createdAt,
   endsAt:new Date(Date.parse(createdAt)+durationDays*86400000).toISOString(),design:'naturalistic_observational',
   consent:{localPlan:true,at:createdAt},status:'active',
   exposureRule:'starting low: level_1 or level_2; high: level_4 or level_5',
   analysisRule:'v10 non-overlapping adjacent full-log pairs, same setting, fixed starting activity/outcome/interval band, both endpoints within plan window'};
}
export function isValidObservationPlan(p){
 try{
  if(!p||p.schemaVersion!==PLAN_SCHEMA_VERSION||p.designVersion!==DESIGN_VERSION||p.functionalModelVersion!==FUNCTIONAL_MODEL_VERSION||p.instrumentVersion!==DYNAMICS_INSTRUMENT_VERSION||p.design!=='naturalistic_observational'||p.consent?.localPlan!==true||p.consent.at!==p.createdAt||!['active','stopped'].includes(p.status))return false;
  const rebuilt=createObservationPlan({...p,planId:p.id,consent:true});
  if(rebuilt.endsAt!==p.endsAt||rebuilt.exposureRule!==p.exposureRule||rebuilt.analysisRule!==p.analysisRule)return false;
  return p.status==='active'?p.stoppedAt===undefined:iso(p.stoppedAt)&&p.stoppedAt>=p.createdAt&&p.stoppedAt<=p.endsAt;
 }catch{return false;}
}
export function loadObservationPlans(profile){
 const seen=new Set();
 return Array.isArray(profile?.observationPlans)?profile.observationPlans.filter(p=>isValidObservationPlan(p)&&!seen.has(p.id)&&seen.add(p.id)):[];
}
export function stopObservationPlan(plan,now=new Date().toISOString()){
 if(!isValidObservationPlan(plan)||plan.status!=='active'||!iso(now)||now<plan.createdAt||now>=plan.endsAt)throw Error('Only a currently open plan can be stopped');
 return {...plan,status:'stopped',stoppedAt:now};
}
export function reviewObservationPlan(plan,moments,{now=new Date().toISOString()}={}){
 if(!isValidObservationPlan(plan)||!iso(now)||now<plan.createdAt)throw TypeError('Invalid plan or review time');
 const end=plan.stoppedAt??plan.endsAt;
 const effectiveEnd=now<end?now:end;
 const state=plan.status==='stopped'?'stopped':now>=end?'ended':'collecting';
 // Apply the original v10 pairing to the full available log up to review time.
 // Never re-pair by selecting only records within the plan's stratum/window.
 const available=moments.filter(m=>!m||!iso(m.recordedAt)||m.recordedAt<=now);
 const result=evaluateRelation(available,{relationId:plan.relationId,contextId:plan.contextId});
 const matching=result.observations.filter(o=>o.startAt>plan.createdAt&&o.endAt<=effectiveEnd&&o.initialActivity===plan.activity&&
    o.stratumId===JSON.stringify([plan.contextId,plan.activity,plan.baseline,plan.intervalBand]));
 const low=matching.filter(o=>o.group==='low'),high=matching.filter(o=>o.group==='high');
 const coverage={low:low.length,high:high.length,total:matching.length};
 const closed=state!=='collecting';
 const directionCounts=entries=>({lower:entries.filter(e=>e.direction==='lower').length,same:entries.filter(e=>e.direction==='same').length,higher:entries.filter(e=>e.direction==='higher').length});
 return {state,coverage,matchedPairIds:matching.map(o=>({startId:o.startId,endId:o.endId})),
   descriptive:closed?{low:directionCounts(low),high:directionCounts(high),contrastDisplayable:low.length>=PAIR_POLICY.minimumPerExposureForDisplay&&high.length>=PAIR_POLICY.minimumPerExposureForDisplay}:null,
   hypothesisStatus:'untested',causalClaim:false,
   limitations:['A local, versioned plan is not a formal preregistration or sealed experiment.','Do not deliberately create high stress, fatigue, pressure or unwanted sensory exposure. Observe naturally occurring variation only.','Only the specified starting state and recorded setting/activity/time band are matched; intervening activity and unmeasured confounders remain unknown.','Coverage is not a target or an obligation. Stop whenever you prefer.','The log may change or be deleted. Review results are recomputed from currently available records; no immutable outcome archive or independent validation exists.']};
}
export function observationDesignDefinition(){
 return {version:DESIGN_VERSION,status:'exploratory_naturalistic_observation',relations:CANDIDATE_RELATIONS,pairPolicy:PAIR_POLICY,intervalBands:PLAN_INTERVALS,
   process:['Choose a personally interesting question.','Inspect existing observation coverage.','Fix a naturally occurring comparison and observation window.','Use voluntary existing momentary check-ins.','Inspect descriptive results after the window ends or is stopped.'],
   restrictions:['No randomization or intervention','No causal claim or scientific validation','No pressure to collect more data','No personal data in this definition']};
}
