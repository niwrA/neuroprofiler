import test from 'node:test';
import assert from 'node:assert/strict';
import { DYNAMIC_FIELDS,createMoment,isValidMoment,loadMoments,appendMoment,observedTimeline,observedTransitions,simultaneousReports,dynamicsInstrumentDraft } from '../src/domain/individual-dynamics.js';
const moment=(sessionId,hour,answers={energy:'level_3',effort:'level_2'},extra={})=>createMoment({sessionId,contextId:'work',recordedAt:'2026-12-06T'+String(hour).padStart(2,'0')+':00:00.000Z',answers,consent:true,...extra});
test('momentary fields are unique and states are separate from conditions',()=>{
 assert.equal(DYNAMIC_FIELDS.length,7);assert.equal(new Set(DYNAMIC_FIELDS.map(f=>f.id)).size,7);
 assert.equal(DYNAMIC_FIELDS.filter(f=>f.kind==='condition').length,2);
});
test('consent, canonical timestamps, known options and substantive responses are required',()=>{
 assert.throws(()=>moment('a',9,{},{}),/substantive/);
 assert.throws(()=>moment('a',9,{energy:'level_2'},{consent:false}),/consent/);
 assert.throws(()=>moment('a',9,{energy:5}),/Invalid response/);
 assert.throws(()=>moment('a',9,{fake:'level_2'}),/Unknown field/);
 assert.throws(()=>moment('a',9,{energy:'level_1'},{recordedAt:'2026-12-06'}),/timestamp/);
});
test('missing categories remain nonnumeric and explicit',()=>{
 const m=moment('a',9,{energy:'uncertain',effort:'level_3',fatigue:'declined'});
 assert.ok(isValidMoment(m));assert.equal(m.responses.find(r=>r.fieldId==='energy').kind,'missing');
 assert.equal(m.responses.find(r=>r.fieldId==='stress').responseId,'unanswered');
 assert.equal(observedTimeline([m],{fieldId:'fatigue'})[0].label,'Prefer not to answer');
 assert.equal(observedTimeline([m],{fieldId:'stress'})[0].label,'Not answered');
 const legacy=structuredClone(m); legacy.responses.find(r=>r.fieldId==='stress').responseId='skipped';
 assert.equal(observedTimeline([legacy],{fieldId:'stress'})[0].label,'Missing (reason unavailable)');
});
test('no historical data migration or duplicate counting',()=>{
 const m=moment('a',9);assert.deepEqual(loadMoments({facetSessions:[m],researchSessions:[m]}),[]);
 assert.deepEqual(loadMoments({dynamicMoments:[m,m]}),[m]);assert.throws(()=>appendMoment([m],m),/Duplicate/);
});
test('timeline sorts actual observations and includes missing points without interpolation',()=>{
 const a=moment('a',9),b=moment('b',10,{effort:'level_2'}),c=moment('c',11,{energy:'level_4'});
 const t=observedTimeline([c,a,b]);assert.deepEqual(t.map(x=>x.id),['a','b','c']);assert.equal(t[1].kind,'missing');
});
test('ordinal transitions count direction without numerical change scores',()=>{
 const r=observedTransitions([moment('a',9,{energy:'level_2'}),moment('b',11,{energy:'level_5'}),moment('c',12,{energy:'level_5'}),moment('d',13,{energy:'level_1'})]);
 assert.deepEqual(r.counts,{higher:1,same:1,lower:1});assert.equal(r.pairs[0].elapsedMinutes,120);assert.ok(!('rate' in r.pairs[0]));
});
test('long gaps and same timestamps are not transitions',()=>{
 const r=observedTransitions([moment('a',1),moment('b',1),moment('c',9),moment('d',16)]);
 assert.equal(r.pairs.length,0);assert.equal(r.excluded.sameTimestamp,1);assert.equal(r.excluded.longGap,1);assert.equal(r.excluded.ambiguousOrder,1);
});
test('missing values and intervening contexts are never bridged',()=>{
 const a=moment('a',9),b=moment('b',10,{effort:'level_2'}),c=moment('c',11),d=moment('d',12,undefined,{contextId:'home'}),e=moment('e',13);
 const r=observedTransitions([a,b,c,d,e],{contextId:'work'});assert.equal(r.pairs.length,0);assert.equal(r.excluded.missing,2);assert.equal(r.excluded.outsideFilter,2);
});
test('simultaneous observations use only the same check-in and retain missing counts',()=>{
 const a=moment('a',9,{energy:'level_5',effort:'level_4'}),b=moment('b',10,{energy:'level_1'}),c=moment('c',11,{effort:'level_5'});
 const r=simultaneousReports([a,b,c]);assert.equal(r.paired,1);assert.equal(r.missing,2);assert.equal(r.cells[4][3],1);
 assert.throws(()=>simultaneousReports([a],{first:'energy',second:'energy'}));
});
test('instrument export is definitions only and never validated by entries',()=>{
 const d=dynamicsInstrumentDraft();assert.equal(d.status,'unvalidated_momentary_pilot');assert.equal(d.fields.length,7);assert.ok(!JSON.stringify(d).includes('recordedAt'));
});

test('tied device times break transitions regardless of record ID, while records stay visible',()=>{
 const make=(a,b,other={})=>[moment('before',9),moment(a,10,{energy:'level_1'},other),moment(b,10,{energy:'level_5',effort:'level_2'}),moment('after',11)];
 for(const records of [make('x','y'),make('y','x').reverse(),make('x','y',{contextId:'home'})]){
   const r=observedTransitions(records,{contextId:'work'});
   assert.deepEqual(r.counts,{higher:0,same:0,lower:0});
   assert.deepEqual(r.pairs,[]);
   assert.equal(r.excluded.sameTimestamp,1);
   assert.equal(r.excluded.ambiguousOrder,2);
   assert.equal(observedTimeline(records).length,4);
   assert.equal(simultaneousReports(records).paired,3);
   const extended=observedTransitions([...records,moment('first',8),moment('last',12)]);
   assert.deepEqual(extended.pairs.map(p=>[p.fromId,p.toId]),[['first','before'],['after','last']]);
 }
});
