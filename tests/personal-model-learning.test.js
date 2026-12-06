import test from 'node:test';
import assert from 'node:assert/strict';
import {createMoment} from '../src/domain/individual-dynamics.js';
import {LEARNING_MODELS,rankedProbabilityScore,evaluatePersonalModels,personalLearningDefinition} from '../src/domain/personal-model-learning.js';
const at=(day,hour,minute=0)=>new Date(Date.UTC(2026,10,day,hour,minute)).toISOString();
const moment=(id,day,hour,minute,answers,extra={})=>createMoment({sessionId:id,recordedAt:at(day,hour,minute),contextId:'work',activity:'thinking',answers,consent:true,...extra});
function fixture(days=20,mutateTest=false,unseen=false){
 const records=[];
 for(let day=1;day<=days;day++)for(const [hour,exposure,outcome] of [[9,1,5],[14,5,1]]){
   const initial=unseen&&day>=15?4:3;
   const y=mutateTest&&day>=15?6-outcome:outcome;
   records.push(moment('s'+day+'-'+hour,day,hour,0,{energy:'level_'+initial,effort:'level_'+exposure}),
    moment('e'+day+'-'+hour,day,hour,30,{energy:'level_'+y}));
 }
 return records;
}
test('normalized ordinal score has correct endpoints and uses ordered thresholds',()=>{
 assert.equal(rankedProbabilityScore([0,0,1,0,0],3),0);
 assert.equal(rankedProbabilityScore([1,0,0,0,0],5),1);
 assert.equal(rankedProbabilityScore([0,1,0,0,0],3),0.25);
 assert.equal(rankedProbabilityScore([0.5,0,0,0,0.5],3),0.25);
 assert.throws(()=>rankedProbabilityScore([1,1,0,0,0],3));
 assert.throws(()=>rankedProbabilityScore([1,0,0,0,0],6));
});
test('insufficient data never produce predictive results or a winner',()=>{
 const r=evaluatePersonalModels(fixture(4));assert.equal(r.status,'insufficient_coverage');assert.deepEqual(r.models,[]);assert.deepEqual(r.cases,[]);assert.equal(r.selectedModel,null);
});
test('chronological UTC day split with disjoint pairs, same holdout for all models',()=>{
 const r=evaluatePersonalModels(fixture());
 assert.equal(r.status,'retrospective_comparison_available');assert.equal(r.trainingPairs,28);assert.equal(r.evaluationPairs,12);
 assert.equal(r.trainingDays,14);assert.equal(r.evaluationDays,6);assert.equal(r.cutoffDay,'2026-11-15');
 assert.equal(r.models.length,5);assert.ok(r.models.every(m=>m.testCount===12));
 assert.ok(r.cases.every(c=>c.day>=r.cutoffDay));
 assert.equal(new Set(r.cases.flatMap(c=>[c.startId,c.endId])).size,24);
});
test('test outcomes never influence fitted probability vectors',()=>{
 const a=evaluatePersonalModels(fixture()),b=evaluatePersonalModels(fixture(20,true));
 assert.deepEqual(a.cases.map(c=>c.models.map(m=>m.probabilities)),b.cases.map(c=>c.models.map(m=>m.probabilities)));
 assert.notEqual(a.models.find(m=>m.id==='exposure').meanScore,b.models.find(m=>m.id==='exposure').meanScore);
});
test('learns exposure-dependent outcome patterns without selecting a causal or winning model',()=>{
 const r=evaluatePersonalModels(fixture());
 const score=id=>r.models.find(m=>m.id===id).meanScore;
 assert.ok(score('exposure')<score('context'));assert.ok(score('exposure')<score('persistence'));
 assert.equal(r.selectedModel,null);assert.equal(r.causalClaim,false);assert.equal(r.calibrationStatus,'not_established');
});
test('each probability vector is normalized and persistence uses starting state',()=>{
 const r=evaluatePersonalModels(fixture());
 for(const c of r.cases)for(const m of c.models){
   assert.ok(m.probabilities.every(p=>p>=0&&p<=1));assert.ok(Math.abs(m.probabilities.reduce((s,p)=>s+p,0)-1)<1e-8);
   assert.ok(m.score>=0&&m.score<=1);
 }
 assert.deepEqual(r.cases[0].models.find(m=>m.id==='persistence').probabilities,[0,0,1,0,0]);
});
test('unseen feature strata explicitly back off to simpler models',()=>{
 const r=evaluatePersonalModels(fixture(20,false,true));
 for(const c of r.cases){
  const get=id=>c.models.find(m=>m.id===id);
  assert.equal(get('exposure').support,0);assert.equal(get('context').support,0);assert.equal(get('state').support,0);
  assert.deepEqual(get('exposure').probabilities,get('marginal').probabilities);
 }
 assert.equal(r.models.find(m=>m.id==='exposure').exactTrainingSupport.zeroSupport,12);
});
test('cross-day pairs excluded rather than split or used for training',()=>{
 const a=moment('a',1,23,45,{energy:'level_3',effort:'level_5'}),b=moment('b',2,0,15,{energy:'level_1'});
 const r=evaluatePersonalModels([a,b]);assert.equal(r.excluded.crossDay,1);assert.equal(r.trainingPairs,0);assert.equal(r.evaluationPairs,0);
});
test('missing outcomes and unknown activity are excluded; context filters do not bridge',()=>{
 const a=moment('a',1,9,0,{energy:'level_3',effort:'level_5'}),b=moment('b',1,9,30,{effort:'level_1'});
 const c=moment('c',1,14,0,{energy:'level_3',effort:'level_1'},{activity:'unknown'}),d=moment('d',1,14,30,{energy:'level_5'});
 const r=evaluatePersonalModels([a,b,c,d]);assert.equal(r.excluded.missing,1);assert.equal(r.excluded.unknownActivity,1);
 assert.equal(evaluatePersonalModels([a,b,c,d],{contextId:'home'}).excluded.outsideFilter,2);
});
test('training and test day ranges are descriptive, not confidence intervals',()=>{
 const r=evaluatePersonalModels(fixture());for(const m of r.models){
  assert.equal(m.dayScores.length,6);assert.ok(m.dayScoreRange[0]<=m.dayScoreRange[1]);assert.ok(!('confidenceInterval' in m));
 }
});
test('other relation definitions retain their own ordinal outcome labels',()=>{
 const r=evaluatePersonalModels([],{relationId:'sensory-fatigue'});assert.equal(r.outcomeField,'fatigue');assert.equal(r.outcomeLabels[0],'None');
 assert.throws(()=>evaluatePersonalModels([],{relationId:'fake'}),RangeError);
});
test('export is method-only and no personal model selected',()=>{
 const d=personalLearningDefinition();assert.equal(d.models.length,LEARNING_MODELS.length);assert.equal(d.policy.priorWeight,5);
 assert.ok(!JSON.stringify(d).includes('startId'));assert.ok(!JSON.stringify(d).includes('trainingPairs'));
});
