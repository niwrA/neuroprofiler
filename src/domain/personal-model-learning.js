/** V11: retrospective chronological evaluation of individual ordinal predictions.
 * Predictions concern the next reported category, not brain state or causal mechanisms.
 */
import { CANDIDATE_RELATIONS, constructEpisodes } from './functional-model.js';
import { DYNAMIC_FIELDS, DYNAMICS_INSTRUMENT_VERSION } from './individual-dynamics.js';
import { CONTEXT_IDS } from './facet-measurement.js';

export const LEARNING_VERSION='personal-model-learning-v11.1';
export const LEARNING_POLICY=Object.freeze({
  trainDayFraction:0.7,minTrainingDays:4,minEvaluationDays:2,minTrainingPairs:20,minEvaluationPairs:10,
  priorWeight:5,categoryCount:5,
  split:'whole UTC days; earliest days train, later days held out; omit cross-day pairs',
  evaluation:'fixed chronological retrospective holdout; no refitting or choosing hyperparameters on held-out outcomes',
  target:'next recorded ordinal response within a retrospectively eligible v10 pair',
  warning:'Sample minima and smoothing are fixed pilot design choices, not statistically established adequacy thresholds.',
});
export const LEARNING_MODELS=Object.freeze([
  {id:'persistence',label:'Persistence',description:'Assume the next category equals the starting category. No fitting.'},
  {id:'marginal',label:'Personal category frequency',description:'Smoothed outcome frequencies of this person’s training pairs, ignoring predictors.'},
  {id:'state',label:'Starting state',description:'Personal frequencies conditional on the starting outcome category, shrunk toward the marginal model.'},
  {id:'context',label:'State and recorded circumstances',description:'Add setting, starting activity and planned interval band; shrink toward the starting-state model.'},
  {id:'exposure',label:'State, circumstances and candidate exposure',description:'Also add the starting exposure category, shrunk toward the context model.'},
].map(Object.freeze));
const uniform=()=>Array(5).fill(1/5);
const emptyCounts=()=>Array(5).fill(0);
const total=a=>a.reduce((sum,n)=>sum+n,0);
const ordinal=(moment,fieldId)=>{
  const response=moment.responses.find(r=>r.fieldId===fieldId);
  return response?.kind==='ordinal'?Number(response.responseId.slice(6)):null;
};
const dayOf=timestamp=>timestamp.slice(0,10);
const keyState=r=>JSON.stringify([r.initial]);
const keyContext=r=>JSON.stringify([r.initial,r.contextId,r.activity,r.intervalBand]);
const keyExposure=r=>JSON.stringify([r.initial,r.contextId,r.activity,r.intervalBand,r.exposure]);
const round=n=>Math.round(n*1e6)/1e6;
/** Normalized ranked probability score: average squared cumulative-probability
 * error over the four thresholds separating five ordered categories.
 */
export function rankedProbabilityScore(probabilities,observedCategory){
  if(!Array.isArray(probabilities)||probabilities.length!==5||probabilities.some(p=>!Number.isFinite(p)||p<0||p>1)||Math.abs(total(probabilities)-1)>1e-8)throw TypeError('Expected five probabilities summing to one');
  if(!Number.isInteger(observedCategory)||observedCategory<1||observedCategory>5)throw RangeError('Expected ordinal category 1–5');
  let cumulative=0,score=0;
  for(let k=1;k<5;k++){
    cumulative+=probabilities[k-1];
    score+=(cumulative-Number(observedCategory<=k))**2;
  }
  return score/4;
}
function add(map,key,outcome){
  if(!map.has(key))map.set(key,emptyCounts());
  map.get(key)[outcome-1]++;
}
function shrink(counts,prior){
  const n=total(counts),weight=LEARNING_POLICY.priorWeight;
  if(n===0)return prior.slice();
  return counts.map((count,i)=>(count+weight*prior[i])/(n+weight));
}
/** Only complete training examples enter model counts. Test outcomes are never
 * passed into this function. The feature keys are constructed from start data
 * and interval band; the end response is the training target only.
 */
function fit(training){
  const marginal=emptyCounts(),state=new Map(),context=new Map(),exposure=new Map();
  for(const row of training){
    marginal[row.outcome-1]++;
    add(state,keyState(row),row.outcome);add(context,keyContext(row),row.outcome);add(exposure,keyExposure(row),row.outcome);
  }
  return {marginal,state,context,exposure};
}
function predictions(model,row){
  const state=model.state.get(keyState(row))??emptyCounts();
  const context=model.context.get(keyContext(row))??emptyCounts();
  const exposure=model.exposure.get(keyExposure(row))??emptyCounts();
  const p0=shrink(model.marginal,uniform());
  const p1=shrink(state,p0),p2=shrink(context,p1),p3=shrink(exposure,p2);
  return [
    {id:'persistence',probabilities:emptyCounts().map((_,i)=>Number(i+1===row.initial)),support:null},
    {id:'marginal',probabilities:p0,support:total(model.marginal)},
    {id:'state',probabilities:p1,support:total(state)},
    {id:'context',probabilities:p2,support:total(context)},
    {id:'exposure',probabilities:p3,support:total(exposure)},
  ];
}
function buildExamples(moments,relation,contextId){
  const result=constructEpisodes(moments), eligible=[],excluded={outsideFilter:0,crossDay:0,missing:0,unknownActivity:0};
  for(const pair of result.episodes){
    const a=pair.start,b=pair.end;
    if(contextId!=='all'&&a.contextId!==contextId){excluded.outsideFilter++;continue;}
    if(dayOf(a.recordedAt)!==dayOf(b.recordedAt)){excluded.crossDay++;continue;}
    eligible.push(pair);
  }
  // The split is based on eligible pair dates, before looking at response
  // completeness or categories. Context filtering does not re-pair records.
  const days=[...new Set(eligible.map(p=>dayOf(p.start.recordedAt)))].sort();
  const splitIndex=days.length>1?Math.max(1,Math.min(days.length-1,Math.floor(days.length*LEARNING_POLICY.trainDayFraction))):days.length;
  const cutoff=days[splitIndex]??null;
  const training=[],evaluation=[];
  for(const pair of eligible){
    const a=pair.start,b=pair.end;
    const initial=ordinal(a,relation.outcome),exposure=ordinal(a,relation.exposure),outcome=ordinal(b,relation.outcome);
    if([initial,exposure,outcome].some(v=>v===null)){excluded.missing++;continue;}
    if(a.activity==='unknown'){excluded.unknownActivity++;continue;}
    const row={startId:a.id,endId:b.id,startAt:a.recordedAt,endAt:b.recordedAt,day:dayOf(a.recordedAt),contextId:a.contextId,activity:a.activity,intervalBand:pair.intervalBand,elapsedMinutes:pair.elapsedMinutes,initial,exposure,outcome};
    (cutoff&&row.day>=cutoff?evaluation:training).push(row);
  }
  return {training,evaluation,cutoff,eligibleDays:days.length,episodeCount:result.episodes.length,quality:result.quality,episodeExcluded:result.excluded,excluded};
}
const mean=values=>values.reduce((sum,n)=>sum+n,0)/values.length;
const uniqueDays=rows=>new Set(rows.map(r=>r.day)).size;
function summarizeModel(cases,id){
  const entries=cases.map(c=>({day:c.day,...c.models.find(m=>m.id===id)}));
  const daily=new Map();
  for(const entry of entries){
    if(!daily.has(entry.day))daily.set(entry.day,[]);
    daily.get(entry.day).push(entry.score);
  }
  const dayScores=[...daily].map(([day,scores])=>({day,count:scores.length,meanScore:round(mean(scores))}));
  const scores=entries.map(e=>e.score);
  const supported=entries.filter(e=>e.support!==null);
  return {id,meanScore:round(mean(scores)),meanDailyScore:round(mean(dayScores.map(d=>d.meanScore))),testCount:scores.length,testDays:dayScores.length,
    dayScoreRange:[Math.min(...dayScores.map(d=>d.meanScore)),Math.max(...dayScores.map(d=>d.meanScore))],dayScores,
    exactTrainingSupport:supported.length?{min:Math.min(...supported.map(e=>e.support)),max:Math.max(...supported.map(e=>e.support)),zeroSupport:supported.filter(e=>e.support===0).length}:null};
}
export function evaluatePersonalModels(moments,{relationId='effort-energy',contextId='all'}={}){
  const relation=CANDIDATE_RELATIONS.find(r=>r.id===relationId);
  if(!relation)throw RangeError('Unknown candidate relation');
  if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw RangeError('Unknown setting');
  const data=buildExamples(moments,relation,contextId);
  const trainingDays=uniqueDays(data.training),evaluationDays=uniqueDays(data.evaluation);
  const checks=[
    {id:'training_pairs',actual:data.training.length,minimum:LEARNING_POLICY.minTrainingPairs},
    {id:'evaluation_pairs',actual:data.evaluation.length,minimum:LEARNING_POLICY.minEvaluationPairs},
    {id:'training_days',actual:trainingDays,minimum:LEARNING_POLICY.minTrainingDays},
    {id:'evaluation_days',actual:evaluationDays,minimum:LEARNING_POLICY.minEvaluationDays},
  ].map(c=>({...c,met:c.actual>=c.minimum}));
  const base={version:LEARNING_VERSION,instrumentVersion:DYNAMICS_INSTRUMENT_VERSION,relationId,contextId,relationTitle:relation.title,outcomeField:relation.outcome,
    outcomeLabels:DYNAMIC_FIELDS.find(f=>f.id===relation.outcome).options.filter(o=>o.id.startsWith('level_')).map(o=>o.label),
    cutoffDay:data.cutoff,eligibleDays:data.eligibleDays,trainingPairs:data.training.length,evaluationPairs:data.evaluation.length,trainingDays,evaluationDays,
    quality:data.quality,episodeExcluded:data.episodeExcluded,excluded:data.excluded,checks,
    selectedModel:null,causalClaim:false,calibrationStatus:'not_established',
    limitations:['Only retrospective same-setting, same-day eligible pairs are evaluated; this is not a forecast of every future moment. Eligibility includes facts known only when the second check-in exists.','The interval band is treated as a specified forecast horizon in this retrospective comparison. The actual interval and future setting are not known in advance.','All models use the same complete cases; missing outcomes and unknown activity are not imputed. Selective check-ins and missingness may bias results.','Probability vectors express a model’s uncertainty about categories; they are not calibrated confidence intervals or measured physiological probabilities.','Daily score ranges describe observed variability, not inferential uncertainty. Sparse support uses fixed shrinkage; it does not create independent observations.','The same held-out observations may be inspected repeatedly as the log changes. This is exploratory retrospective evaluation, not sealed prospective validation.','Better predictive performance does not establish a causal mechanism or imply a personal problem or action. No model is automatically selected.']};
  if(checks.some(c=>!c.met))return {...base,status:'insufficient_coverage',models:[],cases:[]};
  const fitted=fit(data.training);
  const cases=data.evaluation.map(row=>({...row,models:predictions(fitted,row).map(p=>({...p,score:rankedProbabilityScore(p.probabilities,row.outcome)}))}));
  const models=LEARNING_MODELS.map(m=>({...m,...summarizeModel(cases,m.id)}));
  return {...base,status:'retrospective_comparison_available',models,cases};
}
export function personalLearningDefinition(){
  return {version:LEARNING_VERSION,status:'exploratory_retrospective_evaluation',instrumentVersion:DYNAMICS_INSTRUMENT_VERSION,policy:LEARNING_POLICY,models:LEARNING_MODELS,
    score:{name:'Normalized ranked probability score',range:[0,1],direction:'lower_is_better',formula:'sum over k=1..4 of (predicted cumulative P(Y<=k) - 1(observed<=k))^2 / 4'},
    methodsSources:[{title:'Forecasting: Principles and Practice (3rd ed.), time series cross-validation',url:'https://otexts.com/fpp3/tscv.html'},{title:'scoringRules: ranked probability score for ordinal outcomes',url:'https://cran.r-project.org/web/packages/scoringRules/scoringRules.pdf'}],
    privacy:'Method definitions only; no personal observations, parameters or results.',
    restrictions:['No fitted latent brain state or causal mechanism.','No automatic model selection, advice or prospective prediction.','Formal validation, sampling design and a sealed future evaluation are still required.']};
}
