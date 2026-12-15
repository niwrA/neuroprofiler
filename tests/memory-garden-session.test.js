import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
import {isMemoryGardenRecord,loadMemoryGardenRecords} from '../src/application/memory-garden-session.js';
function setup(){
 const bytes=new Map();let seq=0,now='2026-01-01T10:00:00.000Z',fail=false;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('write failed');bytes.set(k,v)},removeItem:k=>bytes.delete(k)});
 const options={repository,initialName:'A',newProfileId:()=> 'synthetic-'+(++seq),clock:()=>now};
 return {w:createLocalWorkspace(options),reload:()=>createLocalWorkspace(options),advance:()=>{now=new Date(Date.parse(now)+10000).toISOString()},fail:v=>fail=v};
}
const request={gridSize:3,objectCount:2,exposureMs:2000,seed:0};
const begin=(w,mode='adaptive',extra={})=>w.execute('memory-garden.start',{request,mode,inputMethod:'keyboard',confirmed:true,...extra});
function complete(w,s,elapsedMs=2000){const recall=w.execute('memory-garden.presented',{sessionId:s.id,elapsedMs});assert.equal(recall.phase,'recall');assert.ok(!('targetCells' in recall));return w.execute('memory-garden.submit',{sessionId:s.id,selectedCells:s.targetCells})}
const raw=w=>w.execute('export.raw',{confirmed:true}).memoryGardenRecords;
test('recreation, cancellation, invalid timing and absent confirmation cannot create retained outcomes',()=>{
 const {w}=setup(),rev=w.revision();
 let s=begin(w,'recreation');assert.throws(()=>w.execute('memory-garden.save',{sessionId:s.id,consent:true}));complete(w,s);assert.throws(()=>w.execute('memory-garden.save',{sessionId:s.id,consent:true}));w.execute('memory-garden.cancel',{sessionId:s.id,confirmed:true});
 s=begin(w);assert.throws(()=>w.execute('memory-garden.submit',{sessionId:s.id,selectedCells:[]}));const result=complete(w,s,5000);assert.equal(result.saveEligible,false);assert.throws(()=>w.execute('memory-garden.save',{sessionId:s.id,consent:true}));w.execute('memory-garden.cancel',{sessionId:s.id,confirmed:true});
 s=begin(w);complete(w,s);assert.throws(()=>w.execute('memory-garden.save',{sessionId:s.id,consent:false}));w.execute('memory-garden.cancel',{sessionId:s.id,confirmed:true});assert.equal(w.revision(),rev);assert.deepEqual(raw(w),[]);
});
test('explicit save is durable, exact, scoped, separately retained and deletable; prior saved is a lower bound',()=>{
 const {w,reload,advance}=setup();let s=begin(w,'adaptive',{temporalContext:{zone:'Europe/Amsterdam',minutesSinceWaking:60}});
 const result=complete(w,s);assert.equal(result.outcome.hits,2);assert.equal(raw(w).length,0);
 advance();w.execute('memory-garden.save',{sessionId:s.id,consent:true});assert.throws(()=>w.execute('memory-garden.save',{sessionId:s.id,consent:true}));
 const r=raw(w)[0];assert.ok(isMemoryGardenRecord(r));assert.equal(r.presentation.source,'browser_callback_proxy');assert.equal(r.temporalContext.minutesSinceWaking,60);assert.equal(r.knownPriorSaved.savedBeforeStart,0);
 assert.equal(loadMemoryGardenRecords({memoryGardenRecords:[r,r]}).length,0);assert.equal(loadMemoryGardenRecords({memoryGardenRecords:[{...r,outcome:{...r.outcome,hits:0}}]}).length,0);
 advance();s=begin(w);complete(w,s);advance();w.execute('memory-garden.save',{sessionId:s.id,consent:true});
 const again=reload();assert.equal(again.execute('memory-garden.history').records.length,2);assert.deepEqual(raw(again)[1].knownPriorSaved,{savedBeforeStart:1,sameConditionsBeforeStart:1});assert.equal(again.execute('workspace.summary').memoryGardenCount,2);
 const id=again.snapshot().activeProfile.id;again.execute('profiles.create',{name:'B'});assert.equal(raw(again).length,0);again.execute('profiles.switch',{id});assert.equal(raw(again).length,2);
 assert.throws(()=>again.execute('memory-garden.delete',{id:r.id,confirmed:false}));again.execute('memory-garden.delete',{id:r.id,confirmed:true});assert.equal(raw(reload()).length,1);
 assert.ok(!JSON.stringify(again.execute('export.portable-preview',{mode:'cognitive'})).includes('memoryGardenRecords'));
});
test('failed write retains completed session for retry; profile switch invalidates it',()=>{
 const {w,fail}=setup();let s=begin(w);complete(w,s);fail(true);assert.throws(()=>w.execute('memory-garden.save',{sessionId:s.id,consent:true}));assert.equal(raw(w).length,0);fail(false);w.execute('memory-garden.save',{sessionId:s.id,consent:true});assert.equal(raw(w).length,1);
 s=begin(w);complete(w,s);const id=w.snapshot().activeProfile.id;w.execute('profiles.create',{name:'B'});w.execute('profiles.switch',{id});assert.throws(()=>w.execute('memory-garden.save',{sessionId:s.id,consent:true}));assert.equal(raw(w).length,1);
});

test('reactive-array-compatible submissions copy validated indices without retaining caller references',()=>{
 const {w}=setup(),s=begin(w);
 w.execute('memory-garden.presented',{sessionId:s.id,elapsedMs:2000});
 const cells=[...s.targetCells],proxy=new Proxy(cells,{});
 const result=w.execute('memory-garden.submit',{sessionId:s.id,selectedCells:proxy});
 assert.equal(result.outcome.hits,2);cells.length=0;
 w.execute('memory-garden.save',{sessionId:s.id,consent:true});
 assert.deepEqual(raw(w)[0].selectedCells,s.targetCells);
});

test('historical saved targets are verified with their own generator without rewriting or pooling',()=>{
 const {w,reload,advance}=setup(),s=begin(w);
 complete(w,s);advance();w.execute('memory-garden.save',{sessionId:s.id,consent:true});
 const current=raw(reload())[0];
 const historical={...current,id:'old-mg',challenge:{...current.challenge,generatorRevision:'mg.shuffle.1',targetCells:[1,6]},selectedCells:[1,6],outcome:{status:'scored',targets:2,hits:2,falseSelections:0,misses:0,exact:true}};
 assert.ok(isMemoryGardenRecord(historical));
 assert.equal(isMemoryGardenRecord({...historical,challenge:{...historical.challenge,generatorRevision:'mg.future'}}),false);
 assert.equal(isMemoryGardenRecord({...historical,challenge:{...historical.challenge,targetCells:[0,1]}}),false);
 assert.deepEqual(loadMemoryGardenRecords({memoryGardenRecords:[historical,current]}),[historical,current]);
});

test('Memory Garden and Pattern Rule Lab cannot start over each other',()=>{
 const {w}=setup();
 let s=begin(w);
 assert.throws(()=>w.execute('game.pattern-transfer.start',{confirmed:true}),/discard the current game round/);
 w.execute('memory-garden.cancel',{sessionId:s.id,confirmed:true});
 const pattern=w.execute('game.pattern-transfer.start',{confirmed:true});
 assert.throws(()=>begin(w),/discard the current activity/);
 w.execute('game.pattern-transfer.cancel',{token:pattern.token,confirmed:true});
 s=begin(w);
 assert.equal(s.phase,'present');
});
