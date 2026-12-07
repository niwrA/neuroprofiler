import test from 'node:test';
import assert from 'node:assert/strict';
import {appendMoment,createMoment,loadMoments} from '../src/domain/individual-dynamics.js';
import {MODEL_LAYERS,CANDIDATE_RELATIONS,PAIR_POLICY,constructEpisodes,evaluateRelation,functionalModelDefinition} from '../src/domain/functional-model.js';
const timestamp=(minutes)=>new Date(Date.UTC(2026,11,6,0,minutes)).toISOString();
const m=(id,minutes,answers={energy:'level_3',effort:'level_2'},extra={})=>createMoment({sessionId:id,recordedAt:timestamp(minutes),contextId:'work',activity:'thinking',answers,consent:true,...extra});
const pair=(n,exposure,after,extra={})=>[m('s'+n,n*240,{energy:'level_3',effort:exposure},extra),m('e'+n,n*240+30,{energy:after},extra)];
test('all candidate relations are explicit, competing and untested',()=>{
 assert.equal(MODEL_LAYERS.length,9);assert.ok(MODEL_LAYERS.some(l=>l.id==='physiology'));assert.ok(MODEL_LAYERS.some(l=>l.id==='learning'));assert.equal(CANDIDATE_RELATIONS.length,4);
 for(const r of CANDIDATE_RELATIONS){assert.notEqual(r.exposure,r.outcome);assert.equal(r.status,'untested');assert.ok(r.alternatives.length>=3);assert.ok(r.alternatives.some(a=>a.includes('Null alternative')));}
});
test('pairs are chronological, disjoint, and selected independently of responses',()=>{
 const records=[m('d',90),m('b',30,{effort:'level_1'}),m('a',0),m('c',60)];
 const r=constructEpisodes(records);assert.deepEqual(r.episodes.map(e=>[e.start.id,e.end.id]),[['a','b'],['c','d']]);
 assert.equal(r.excluded.alreadyUsed,1);
 const result=evaluateRelation(records);assert.equal(result.excluded.missingResponse,1);assert.equal(result.usableEpisodes,1);
});
test('short, long and cross-context gaps cannot create eligible pairs',()=>{
 const records=[m('a',0),m('b',10),m('c',200),m('d',230,undefined,{contextId:'home'})];
 const r=constructEpisodes(records);assert.equal(r.episodes.length,0);assert.equal(r.excluded.intervalOutsideWindow,2);assert.equal(r.excluded.differentContext,1);
});
test('exact interval boundaries and bands are retained',()=>{
 const r=constructEpisodes([m('a',0),m('b',15),m('c',300),m('d',480)]);
 assert.deepEqual(r.episodes.map(e=>[e.elapsedMinutes,e.intervalBand]),[[15,'15–60 min'],[180,'>60–180 min']]);
});
test('filter does not bridge an intervening setting',()=>{
 const r=evaluateRelation([m('a',0),m('b',30,undefined,{contextId:'home'}),m('c',60)],{contextId:'work'});
 assert.equal(r.episodeCount,0);assert.equal(r.usableEpisodes,0);
});
test('same-timestamp observations do not produce ordered episodes',()=>{
 const r=constructEpisodes([m('a',0),m('b',30),m('c',30),m('d',60)]);
 assert.equal(r.episodes.length,0);assert.equal(r.quality.ambiguousTimestamps,1);assert.equal(r.excluded.ambiguousTimestamp,3);
});
test('duplicates, conflicting IDs and invalid records are audited',()=>{
 const a=m('a',0),b=m('b',60),conflict=m('a',30);
 const r=constructEpisodes([a,a,conflict,b,{}]);
 assert.equal(r.quality.duplicateIds,2);assert.equal(r.quality.conflictingIds,1);assert.equal(r.quality.invalidRecords,1);assert.equal(r.episodes.length,0);
});
test('a conflicting record prevents pairing across its timestamp',()=>{
 const r=constructEpisodes([m('s',0),m('x',20),m('x',25),m('e',60)]);
 assert.equal(r.episodes.length,0);assert.equal(r.excluded.conflictingRecordBetween,1);
});
test('middle exposure, unknown activity and missing outcome are separately excluded',()=>{
 const a=pair(0,'level_3','level_2'),b=pair(1,'level_5','level_1',{activity:'unknown'}),c=[m('s2',480),m('e2',510,{effort:'level_3'})];
 const r=evaluateRelation([...a,...b,...c]);assert.equal(r.usableEpisodes,0);assert.deepEqual(r.excluded,{outsideFilter:0,missingResponse:1,middleExposure:1,unknownActivity:1});
});
test('baseline outcome, initial activity and elapsed-time band are not pooled',()=>{
 const records=[...pair(0,'level_1','level_1'),...pair(1,'level_5','level_1',{activity:'social'}),
 m('s2',480,{energy:'level_4',effort:'level_5'}),m('e2',510,{energy:'level_1'}),
 m('s3',720,{energy:'level_3',effort:'level_5'}),m('e3',810,{energy:'level_1'})];
 const r=evaluateRelation(records);assert.equal(r.comparisons.length,4);assert.equal(r.displayableStrata,0);
 assert.ok(r.comparisons.every(s=>s.comparison===null));
});
test('descriptive contrast shows direction counts only after sufficient coverage in each group',()=>{
 const records=[...pair(0,'level_1','level_3'),...pair(1,'level_2','level_4'),...pair(2,'level_1','level_2'),...pair(3,'level_4','level_2'),...pair(4,'level_5','level_1'),...pair(5,'level_5','level_3')];
 const r=evaluateRelation(records);assert.equal(r.displayableStrata,1);assert.equal(r.status,'descriptive_contrast_available');
 assert.deepEqual(r.comparisons[0].comparison,{lowExpectedCount:1,highExpectedCount:2,lowTotal:3,highTotal:3});
 assert.equal(r.hypothesisStatus,'untested');assert.equal(r.causalClaim,false);
 assert.equal(r.usableEpisodes,6);assert.ok(!('effect' in r));
});
test('small groups remain descriptive counts without contrast',()=>{
 const r=evaluateRelation([...pair(0,'level_1','level_2'),...pair(1,'level_5','level_2')]);
 assert.equal(r.displayableStrata,0);assert.equal(r.comparisons[0].comparison,null);
 assert.equal(r.status,'insufficient_comparable_coverage');
});
test('direction is field-specific, not always a decrease',()=>{
 const a=m('a',0,{sensoryLoad:'level_5',fatigue:'level_2'}),b=m('b',30,{fatigue:'level_4'});
 const r=evaluateRelation([a,b],{relationId:'sensory-fatigue'});
 assert.equal(r.relation.expected,'higher');assert.equal(r.comparisons[0].high.higher,1);
});
test('definition export contains no personal results and remains unfitted',()=>{
 const d=functionalModelDefinition();assert.equal(d.status,'candidate_model_not_fitted');assert.equal(d.pairPolicy.minimumPerExposureForDisplay,3);
 assert.ok(!JSON.stringify(d).includes('startId'));assert.ok(!JSON.stringify(d).includes('recordedAt'));
 assert.throws(()=>evaluateRelation([],{relationId:'unknown'}),RangeError);assert.throws(()=>constructEpisodes(null),TypeError);
});

test('adding a valid check-in retains the raw conflict evidence used by v10',()=>{
 const records=[m('s',0),m('x',20),null,m('x',25)];
 const added=m('e',60);
 const saved=appendMoment(records,added);
 assert.deepEqual(saved,[...records,added]);
 assert.equal(loadMoments({dynamicMoments:saved}).length,3);
 const result=constructEpisodes(saved);
 assert.equal(result.quality.invalidRecords,1);
 assert.equal(result.quality.conflictingIds,1);
 assert.equal(result.excluded.conflictingRecordBetween,1);
 assert.equal(result.episodes.length,0);
});
