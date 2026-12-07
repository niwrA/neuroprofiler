/** V10: explicit, inspectable candidate relations over observed states.
 * This is a hypothesis model, not an estimated brain or state-space model.
 */
import { DYNAMIC_FIELDS, DYNAMICS_INSTRUMENT_VERSION, isValidMoment } from './individual-dynamics.js';
import { CONTEXT_IDS } from './facet-measurement.js';

export const FUNCTIONAL_MODEL_VERSION='functional-model-v10.1';
export const MODEL_LAYERS=Object.freeze([
  {id:'physiology',label:'Physiological regulation',source:'V26–27 mechanistic catalogs and separate physiological/endocrine observations',role:'Biological regulation constrains functional processes across fast, recurring and lifelong timescales. General mechanisms, reported physiological and hormonal history and measured signals remain distinct; no individual neurochemical or endocrine state is estimated.'},
  {id:'learning',label:'Learning and acquired strategies',source:'Reported experience and future task learning observations',role:'Experience-dependent plasticity, habits, skills and strategies interact with physiology and context; not inferred independently from behavior.'},
  {id:'profile',label:'Reported tendencies and preferences',source:'V22 functional inquiry, legacy general/context assessment and v8 facet reports',role:'Hypothesis context only. Not a latent trait estimate or numeric model parameter.'},
  {id:'state',label:'Reported momentary state',source:'v9 momentary instrument',role:'Energy, fatigue, stress, motivation and effort; ordinal self-reports.'},
  {id:'conditions',label:'Reported conditions',source:'v9 momentary instrument',role:'Setting, sensory load, time pressure. Conditions between check-ins are unknown.'},
  {id:'activity',label:'Reported activity',source:'v9 momentary instrument',role:'Activity at the recording time, not duration or continuous exposure.'},
  {id:'history',label:'Recorded history',source:'ordered v9 check-ins',role:'Observed sequences only, not a reconstruction of unobserved states.'},
  {id:'mechanisms',label:'Candidate mechanisms',source:'conceptual v3 hypothesis families',role:'Alternative explanations. No mechanism is identified from reports.'},
  {id:'evaluation',label:'Personal evaluation',source:'V23 voluntary personal evaluation; not inferred from scores',role:'Only the person can decide whether an experience is desirable or a problem.'},
]);
const candidate=(spec)=>Object.freeze({...spec,alternatives:Object.freeze(spec.alternatives),mechanisms:Object.freeze(spec.mechanisms),status:'untested'});
export const CANDIDATE_RELATIONS=Object.freeze([
  candidate({
    id:'effort-energy',title:'Mental effort and subsequent usable energy',exposure:'effort',outcome:'energy',expected:'lower',
    prediction:'For comparable starting energy and recorded setting/activity/time interval, lower subsequent energy may occur more frequently after high than after low reported effort.',
    mechanisms:['energetic regulation','attention regulation'],
    alternatives:['Starting fatigue, sleep or task difficulty may increase effort and precede lower energy.','An absorbing or rewarding activity may involve high effort without subsequent energy loss.','The activity, demands or recovery opportunities may change between reports.','Null alternative: no reproducible difference between exposure categories.'],
  }),
  candidate({
    id:'sensory-fatigue',title:'Sensory load and subsequent fatigue',exposure:'sensoryLoad',outcome:'fatigue',expected:'higher',
    prediction:'For comparable starting fatigue and recorded setting/activity/time interval, higher subsequent fatigue may occur more frequently after high than after low reported sensory load.',
    mechanisms:['perceptual processing','energetic regulation','arousal regulation'],
    alternatives:['Fatigue may increase perceived sensory load rather than follow it.','Social, physical or cognitive demands may vary alongside sensory load.','Preferred or controllable stimulation may be experienced differently from unwanted stimulation.','Null alternative: no reproducible difference between exposure categories.'],
  }),
  candidate({
    id:'pressure-stress',title:'Time pressure and subsequent experienced stress',exposure:'timePressure',outcome:'stress',expected:'higher',
    prediction:'For comparable starting stress and recorded setting/activity/time interval, higher subsequent stress may occur more frequently after high than after low reported time pressure.',
    mechanisms:['arousal regulation','prediction and uncertainty'],
    alternatives:['Stress may alter the perceived urgency of tasks.','A deadline may be resolved before the next check-in.','Autonomy, task meaning or resources may explain differences in experienced pressure.','Null alternative: no reproducible difference between exposure categories.'],
  }),
  candidate({
    id:'motivation-effort',title:'Motivation and subsequent mental effort',exposure:'motivation',outcome:'effort',expected:'lower',
    prediction:'For comparable starting effort and recorded setting/activity/time interval, lower subsequent effort may occur more frequently after high than after low reported motivation.',
    mechanisms:['motivation and learning','executive control'],
    alternatives:['Motivation may increase willingness to choose demanding tasks, producing greater rather than lower effort.','Task clarity, skill and access to support may influence both motivation and effort.','The intended activity may change before the next report.','Null alternative: no reproducible difference between exposure categories.'],
  }),
]);
export const PAIR_POLICY=Object.freeze({
  minimumMinutes:15,maximumMinutes:180,shortIntervalMaximumMinutes:60,
  pairing:'greedy_non_overlapping_adjacent_full_log',
  sameContext:true,uniqueTimestamps:true,
  lowerExposure:Object.freeze(['level_1','level_2']),upperExposure:Object.freeze(['level_4','level_5']),
  minimumPerExposureForDisplay:3,
  strata:Object.freeze(['contextId','initialActivity','baselineOutcome','intervalBand']),
  note:'Pilot analysis conventions, not validated biological thresholds. The data are retrospective exploratory analyses of momentary self-reports, not preregistered tests.',
});
const countDirections=()=>({lower:0,same:0,higher:0,total:0});
const field=(id)=>DYNAMIC_FIELDS.find(f=>f.id===id);
const response=(moment,id)=>moment.responses.find(r=>r.fieldId===id);
const ordinal=(r)=>r?.kind==='ordinal'?Number(r.responseId.slice(6)):null;
const label=(fieldId,responseId)=>field(fieldId)?.options.find(o=>o.id===responseId)?.label??responseId;
const bandFor=minutes=>minutes<=PAIR_POLICY.shortIntervalMaximumMinutes?'15–60 min':'>60–180 min';
/** Duplicate IDs with identical records count once; conflicting copies are excluded.
 * Ambiguous timestamps cannot establish temporal order. Invalid records cannot enter an analysis.
 */
function prepareMoments(input){
  if(!Array.isArray(input))throw TypeError('Expected moment array');
  const valid=new Map(),conflicting=new Set();
  let invalid=0,duplicates=0;
  for(const record of input){
    if(!isValidMoment(record)){invalid++;continue;}
    const signature=JSON.stringify([record.recordedAt,record.contextId,record.activity,record.instrumentVersion,record.responses.map(r=>[r.fieldId,r.responseId,r.kind]).sort((a,b)=>a[0].localeCompare(b[0]))]);
    if(valid.has(record.id)){
      duplicates++;
      if(valid.get(record.id).signature!==signature)conflicting.add(record.id);
    }else valid.set(record.id,{record,signature});
  }
  // Ambiguous but structurally valid conflicting records act as temporal barriers.
  const barriers=new Set(input.filter(r=>r&&conflicting.has(r.id)&&isValidMoment(r)).map(r=>r.recordedAt));
  const records=[...valid.values()].filter(r=>!conflicting.has(r.record.id)).map(r=>r.record).sort((a,b)=>a.recordedAt.localeCompare(b.recordedAt)||a.id.localeCompare(b.id));
  const timestampCounts=new Map();
  for(const r of records)timestampCounts.set(r.recordedAt,(timestampCounts.get(r.recordedAt)||0)+1);
  const ambiguous=new Set([...timestampCounts].filter(([,n])=>n>1).map(([time])=>time));
  return {records,ambiguous,barriers:[...barriers].sort(),quality:{inputRecords:input.length,validUniqueRecords:records.length,invalidRecords:invalid,duplicateIds:duplicates,conflictingIds:conflicting.size,ambiguousTimestamps:ambiguous.size}};
}
/** Pair selection is fixed before reading exposure/outcome categories. A used
 * observation cannot reappear in another pair, even if a selected item is missing.
 * Filter only after pairing, so UI selection cannot bridge intervening records.
 */
export function constructEpisodes(moments){
  const {records,ambiguous,barriers,quality}=prepareMoments(moments);
  const excluded={ambiguousTimestamp:0,conflictingRecordBetween:0,intervalOutsideWindow:0,differentContext:0,alreadyUsed:0};
  const used=new Set(),episodes=[];
  for(let i=1;i<records.length;i++){
    const a=records[i-1],b=records[i];
    if(ambiguous.has(a.recordedAt)||ambiguous.has(b.recordedAt)){excluded.ambiguousTimestamp++;continue;}
    if(barriers.some(t=>t>=a.recordedAt&&t<=b.recordedAt)){excluded.conflictingRecordBetween++;continue;}
    const elapsed=(Date.parse(b.recordedAt)-Date.parse(a.recordedAt))/60000;
    if(elapsed<PAIR_POLICY.minimumMinutes||elapsed>PAIR_POLICY.maximumMinutes){excluded.intervalOutsideWindow++;continue;}
    if(a.contextId!==b.contextId){excluded.differentContext++;continue;}
    if(used.has(a.id)||used.has(b.id)){excluded.alreadyUsed++;continue;}
    used.add(a.id);used.add(b.id);
    episodes.push({start:a,end:b,elapsedMinutes:Math.round(elapsed*1000)/1000,intervalBand:bandFor(elapsed)});
  }
  return {episodes,quality,excluded};
}
export function evaluateRelation(moments,{relationId='effort-energy',contextId='all'}={}){
  const relation=CANDIDATE_RELATIONS.find(r=>r.id===relationId);
  if(!relation)throw RangeError('Unknown candidate relation');
  return evaluateTemporalContrast(moments,{relation,contextId});
}
/** Shared descriptive pairing/stratification implementation. Only approved
 * protocol definitions from domain/application code are supplied by callers. */
export function evaluateTemporalContrast(moments,{relation,contextId='all',moderatorField=null}={}){
  if(!relation||!field(relation.exposure)||!field(relation.outcome)||relation.exposure===relation.outcome||!['lower','same','higher'].includes(relation.expected))throw RangeError('Invalid temporal contrast definition');
  if(moderatorField!==null&&(!field(moderatorField)||[relation.exposure,relation.outcome].includes(moderatorField)))throw RangeError('Invalid additional starting field');
  if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw RangeError('Unknown context');
  const {episodes,quality,excluded:episodeExcluded}=constructEpisodes(moments);
  const excluded={outsideFilter:0,missingResponse:0,middleExposure:0,unknownActivity:0,...(moderatorField?{missingModerator:0}:{})};
  const strata=new Map(),observations=[];
  for(const episode of episodes){
    const {start:a,end:b,intervalBand,elapsedMinutes}=episode;
    if(contextId!=='all'&&a.contextId!==contextId){excluded.outsideFilter++;continue;}
    const exp=response(a,relation.exposure),before=response(a,relation.outcome),after=response(b,relation.outcome);
    const x=ordinal(exp),y0=ordinal(before),y1=ordinal(after);
    if(x===null||y0===null||y1===null){excluded.missingResponse++;continue;}
    const group=PAIR_POLICY.lowerExposure.includes(exp.responseId)?'low':PAIR_POLICY.upperExposure.includes(exp.responseId)?'high':null;
    if(!group){excluded.middleExposure++;continue;}
    if(a.activity==='unknown'){excluded.unknownActivity++;continue;}
    const direction=y1>y0?'higher':y1<y0?'lower':'same';
    const moderator=moderatorField?response(a,moderatorField):null;
    if(moderatorField&&ordinal(moderator)===null){excluded.missingModerator++;continue;}
    const additional=moderatorField?{moderatorField,moderatorResponseId:moderator.responseId,moderatorLabel:label(moderatorField,moderator.responseId)}:{};
    const key=JSON.stringify([a.contextId,a.activity,before.responseId,intervalBand,...(moderatorField?[moderatorField,moderator.responseId]:[])]);
    if(!strata.has(key))strata.set(key,{id:key,contextId:a.contextId,initialActivity:a.activity,baselineOutcome:before.responseId,baselineLabel:label(relation.outcome,before.responseId),intervalBand,...additional,low:countDirections(),high:countDirections()});
    const bucket=strata.get(key)[group];
    bucket[direction]++;bucket.total++;
    observations.push({startId:a.id,endId:b.id,startAt:a.recordedAt,endAt:b.recordedAt,elapsedMinutes,contextId:a.contextId,initialActivity:a.activity,endActivity:b.activity,group,exposureLabel:label(relation.exposure,exp.responseId),beforeLabel:label(relation.outcome,before.responseId),afterLabel:label(relation.outcome,after.responseId),direction,stratumId:key,...additional});
  }
  const comparisons=[...strata.values()].map(s=>{
    const minimum=PAIR_POLICY.minimumPerExposureForDisplay;
    const displayable=s.low.total>=minimum&&s.high.total>=minimum;
    // Fractions refer only to observed categorical directions. No interval scores, p-values or fitted parameter.
    const expected=relation.expected;
    return {...s,displayable,comparison:displayable?{lowExpectedCount:s.low[expected],highExpectedCount:s.high[expected],lowTotal:s.low.total,highTotal:s.high.total}:null};
  }).sort((a,b)=>Number(b.displayable)-Number(a.displayable)||b.low.total+b.high.total-a.low.total-a.high.total||a.id.localeCompare(b.id));
  return {modelVersion:FUNCTIONAL_MODEL_VERSION,instrumentVersion:DYNAMICS_INSTRUMENT_VERSION,relation,contextId,quality,episodeExcluded,excluded,episodeCount:episodes.length,usableEpisodes:observations.length,observations,comparisons,displayableStrata:comparisons.filter(s=>s.displayable).length,
    status:comparisons.some(s=>s.displayable)?'descriptive_contrast_available':'insufficient_comparable_coverage',
    hypothesisStatus:'untested',causalClaim:false,
    limitations:['Starting conditions and activity are not continuous exposure measurements.','The same setting, activity category, baseline category and broad time band do not eliminate confounding.','Unmeasured sleep, health, prior activity, support and changes between reports may matter.','Disjoint pairs can still be statistically dependent within a person.','No pooled effect, significance test, causal conclusion, mechanism estimate or prediction is produced.','The display minimum is arbitrary and does not establish reliability or adequate sample size.']};
}
export function functionalModelDefinition(){
  return {version:FUNCTIONAL_MODEL_VERSION,status:'candidate_model_not_fitted',instrumentVersion:DYNAMICS_INSTRUMENT_VERSION,layers:MODEL_LAYERS,relations:CANDIDATE_RELATIONS,pairPolicy:PAIR_POLICY,
    conceptualEquation:'x(t+delta) = F_theta(x(t), c(t), a(t), h(t)) + epsilon; y(t) = G(x(t), c(t)) + eta',
    implementation:'Only directly reported ordinal state categories and observed temporal contrasts are evaluated. No latent states, theta parameters or observation model are estimated.',
    futureRequirements:['Prospectively fixed questions and sampling plan','Independent response-process and reliability evidence','Relevant history and interval-level condition observations','Temporal holdout and comparison with simple persistence baselines','Explicit uncertainty and suitability review with the person'],
    privacy:'Definition only; no individual records or derived personal results.'};
}
