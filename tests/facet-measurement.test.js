import test from 'node:test';
import assert from 'node:assert/strict';
import { FACETS,FACET_TOPICS,FACET_INSTRUMENT_VERSION,createFacetSession,isValidFacetSession,loadFacetSessions,appendFacetSession,summarizeFacets,facetInstrumentDraft } from '../src/domain/facet-measurement.js';
const now='2026-12-06T10:00:00.000Z';
const make=(extra={})=>createFacetSession({topicId:'social',contextId:'friends',occasionDate:'2026-12-05',recordedAt:now,consent:true,answers:{capacity:'level_5',preference:'level_5',effort:'level_5',behavior:'level_4',consequence:'level_1'},...extra});
test('six facets, three pilot topics and five distinct items per topic',()=>{
  assert.equal(FACETS.length,6);assert.equal(FACET_TOPICS.length,3);
  assert.equal(new Set(FACET_TOPICS.flatMap(t=>t.items.map(i=>i.id))).size,15);
  for(const t of FACET_TOPICS)assert.equal(t.items.length,5);
});
test('capacity, enjoyment, effort and after-effect can differ without an inconsistency or composite',()=>{
  const s=make();assert.ok(isValidFacetSession(s));assert.equal(s.responses.find(r=>r.facetId==='capacity').responseId,'level_5');assert.equal(s.responses.find(r=>r.facetId==='consequence').responseId,'level_1');assert.ok(!Object.hasOwn(s,'score'));
  assert.equal(s.instrumentVersion,FACET_INSTRUMENT_VERSION);assert.equal(s.origin,'retrospective_self_report');
});
test('explicit consent and recent real calendar dates are required',()=>{
  assert.throws(()=>make({consent:false}),/consent/);
  for(const occasionDate of ['2026-12-07','2026-11-29','2026-02-31'])assert.throws(()=>make({occasionDate}));
  assert.ok(isValidFacetSession(make({occasionDate:'2026-11-30'})));
});
test('uncertain, not applicable, declined and untouched responses stay distinct and nonnumeric',()=>{
  const s=make({answers:{capacity:'uncertain',preference:'not_applicable',effort:'declined',behavior:'level_3'}});
  assert.equal(s.responses.find(r=>r.facetId==='capacity').responseKind,'missing');
  assert.equal(s.responses.find(r=>r.facetId==='preference').responseId,'not_applicable');
  assert.equal(s.responses.find(r=>r.facetId==='consequence').responseId,'unanswered');
  assert.equal(s.responses.find(r=>r.facetId==='effort').responseId,'declined');
  const result=summarizeFacets([s],{topicId:'social'});
  assert.equal(result.facets[0].answered,0);assert.equal(result.facets[0].missing,1);
});
test('invalid answers, conditions, contexts and empty sessions are rejected',()=>{
  assert.throws(()=>make({answers:{capacity:100}}),/Invalid response/);
  assert.throws(()=>make({answers:{IQ:'level_5'}}),/Unknown facet/);
  assert.throws(()=>make({conditions:{support:'high'}}),/Invalid condition/);
  assert.throws(()=>make({contextId:'fake'}),/Unknown context/);
  assert.throws(()=>make({answers:{},conditions:{}}),/substantive/);
  assert.throws(()=>make({note:'x'.repeat(1001)}),/1000/);
});
test('conditions are recorded separately and can be recorded when all items are missing',()=>{
  const s=make({answers:{},conditions:{support:'substantial',opportunity:'limited'}});
  assert.ok(isValidFacetSession(s));assert.equal(s.conditions.support,'substantial');assert.ok(s.responses.every(r=>r.responseKind==='missing'));
});
test('legacy scores and old research sessions never become new facet observations',()=>{
  assert.deepEqual(loadFacetSessions({scores:{sociability:90},observations:[{}],researchSessions:[make()]}),[]);
});
test('duplicate sessions and altered item identities do not count',()=>{
  const a=make(),b=structuredClone(a);b.responses[0].itemId='other';
  assert.equal(isValidFacetSession(b),false);assert.deepEqual(loadFacetSessions({facetSessions:[a,a,b]}),[a]);
  assert.throws(()=>appendFacetSession([a],a),/Duplicate/);
});
test('summaries retain missing categories and do not pool topics or contexts when filtered',()=>{
  const a=make({id:'a'}),b=make({id:'b',contextId:'work'}),c=make({id:'c',topicId:'focus'}),d=make({id:'d',answers:{capacity:'uncertain',effort:'level_2'}});
  const result=summarizeFacets([a,b,c,d],{topicId:'social',contextId:'friends'});
  assert.equal(result.sessionCount,2);assert.equal(result.distinctOccasionDates,1);
  assert.equal(result.facets[0].answered,1);assert.equal(result.facets[0].missing,1);assert.equal(result.facets[0].counts.find(c=>c.id==='uncertain').count,1);
  assert.ok(!JSON.stringify(result).includes('"mean"'));assert.equal(result.facets[0].latest,'Not sure / cannot recall');
});
test('pilot instrument export contains definitions but no private data',()=>{
  const draft=facetInstrumentDraft();assert.equal(draft.status,'unvalidated_pilot');assert.equal(draft.topics.length,3);assert.ok(!JSON.stringify(draft).includes('recordedAt'));
});

test('older ambiguous draft codes are retained but are not interpreted as refusal',()=>{
  const entry=make({answers:{capacity:'level_3'}});
  entry.responses.find(r=>r.facetId==='effort').responseId='skipped';
  assert.deepEqual(loadFacetSessions({facetSessions:[entry]}),[entry]);
  const effort=summarizeFacets([entry],{topicId:'social'}).facets.find(f=>f.facetId==='effort');
  assert.equal(effort.latest,'Missing (reason unavailable)');
  assert.equal(effort.answered,0);
  assert.equal(effort.counts.find(r=>r.id==='declined').count,0);
  assert.equal(effort.counts.find(r=>r.id==='skipped').count,1);
});
