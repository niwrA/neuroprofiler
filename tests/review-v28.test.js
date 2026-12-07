import test from 'node:test';
import assert from 'node:assert/strict';
import {createPhysiologyRecord,physiologyHistory} from '../src/domain/physiological-regulation.js';
import {createEndocrineRecord,endocrineHistory} from '../src/domain/endocrine-lifespan.js';
import {cognitivePerformance} from '../src/domain/cognitive-processes.js';
import {RECALL_LENGTHS,RECALL_VARIANTS,RECALL_VERSION,isRecallRecord,scoreRecallTrial} from '../src/domain/sequence-recall.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';

const at='2026-12-07T10:00:00.000Z';
const ph=(id,contextId,hunger,irritability)=>createPhysiologyRecord({id,contextId,recordedAt:at,reports:{hunger,irritability},consent:true});
const en=(id,observedDate)=>createEndocrineRecord({id,observedDate,recordedAt:at,stage:null,bleeding:'onset',hormonalContext:null,symptoms:{},consent:true});
const work=ph('both','work','level_4','level_4'),self=ph('both','self','level_1','level_1'),independent=ph('other','work','level_2','level_2');
const early=en('ambiguous','2026-11-02'),late=en('ambiguous','2026-11-12'),dec=en('dec','2026-12-01');

test('physiology histories exclude conflicting identities before a setting filter and deduplicate equivalent fields',()=>{
 for(const r of [[work,self,independent],[self,work,independent]]){
  const h=physiologyHistory(r,{contextId:'work'});
  assert.equal(h.recordCount,1);assert.equal(h.conflictingIds,1);assert.equal(h.counts[3][3],0);
  assert.equal(physiologyHistory(r,{contextId:'self'}).recordCount,0);
 }
 const h=physiologyHistory([work,{...work,reports:{irritability:'level_4',hunger:'level_4'},extension:'private'},independent],{contextId:'work'});
 assert.equal(h.recordCount,2);assert.equal(h.conflictingIds,0);assert.equal(h.counts[3][3],1);
 assert.ok(!JSON.stringify(h).includes('private'));
});

test('endocrine date gaps do not pick an arbitrary copy with the same ID',()=>{
 for(const r of [[early,late,dec],[late,early,dec]]){
  const h=endocrineHistory(r);assert.equal(h.recordCount,1);assert.equal(h.conflictingIds,1);assert.deepEqual(h.intervals,[]);
 }
 assert.equal(endocrineHistory([early,{...early},dec]).intervals[0].days,29);
});

test('confirmed deletion removes only the chosen observation and keeps excluded raw data',()=>{
 const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)};
 const repo=()=>createLocalProfileRepository(storage);const open=()=>createLocalWorkspace({repository:repo(),initialName:'A',newProfileId:()=> 'active',clock:()=>at});
 open();const adapter=repo(),collection=adapter.read(),p=collection.profiles[0];
 p.physiologyRecords=[work,self,null,{unrecognized:'preserve'},independent];
 p.endocrineRecords=[early,late,{malformed:true},dec];adapter.write(collection);
 const w=open();
 assert.equal(w.execute('physiology.history',{contextId:'work'}).conflictingIds,1);assert.equal(w.execute('endocrine.history').conflictingIds,1);
 assert.throws(()=>w.execute('physiology.delete',{id:'other',confirmed:false}));
 for(const [kind,id,conflict] of [['physiology','other','both'],['endocrine','dec','ambiguous']]){
  assert.throws(()=>w.execute(kind+'.delete',{id:conflict,confirmed:true}));
  w.execute(kind+'.delete',{id,confirmed:true});
 }
 const raw=open().execute('export.raw',{confirmed:true});
 assert.deepEqual(raw.physiologyRecords,[work,self,null,{unrecognized:'preserve'}]);
 assert.deepEqual(raw.endocrineRecords,[early,late,{malformed:true}]);
});

test('recall attempts with a shared start have ranges but no implied relative order',()=>{
 const variant=RECALL_VARIANTS[0];
 const make=(id,correct,startedAt=at)=>({id,instrumentId:variant.instrumentId,variantId:variant.id,version:RECALL_VERSION,startedAt,recordedAt:at,effort:'low',consent:true,administration:{renderer:'test',responseMethod:'keyboard'},trials:RECALL_LENGTHS.map((length,i)=>{const sequence=Array.from({length},(_,n)=>String(n+1)),response=correct?sequence:sequence.map(()=> '9');return {practice:i===0,sequence,response,...scoreRecallTrial(sequence,response,variant.responseOrder)}})});
 for(const [id1,id2] of [['a','z'],['z','a']]){
  const rows=[make(id1,true),make(id2,false),make('previous',true,'2026-12-07T09:30:00.000Z')];
  assert.ok(rows.every(isRecallRecord));
  const g=cognitivePerformance({recallRecords:rows},{processId:'short-term-memory'}).protocols[0];
  assert.equal(g.attemptCount,3);assert.deepEqual(g.observedExactRange,[0,6]);assert.deepEqual(g.attempts.map(r=>r.recordedAttemptOrder),[1,null,null]);
 }
});
