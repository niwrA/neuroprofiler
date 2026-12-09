import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-08T10:00:00.000Z',later='2026-12-08T10:10:00.000Z';
const admin={renderer:'vue-verbal-pairs-v1',responseMethod:'keyboard'};
function fixture(){
 const bytes=new Map();let n=0,now=at,fail=false;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)});
 const options={repository,initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now};
 return {w:createLocalWorkspace(options),reload:()=>createLocalWorkspace(options),time:t=>now=t,fail:()=>fail=true,recover:()=>fail=false};
}
const action=(w,s,type,response)=>w.execute('learning.action',{sessionId:s.id,event:{token:s.token,type,...(type==='answer'?{response}:{})}});
function acquire(w,extra={}){
 let s=w.execute('learning.start',{formId:'form-a',administration:admin,confirmed:true,...extra});
 assert.throws(()=>w.execute('pattern.start',{administration:{},confirmed:true}));
 for(let i=0;i<3;i++){
  const answers=Object.fromEntries(s.pairs.map(p=>[p.cue,p.target]));
  s=action(w,s,'next');
  for(let j=0;j<6;j++){
   const old=s;assert.equal(s.target,undefined);s=action(w,s,'answer',answers[s.cue]);assert.throws(()=>action(w,old,'answer','wrong'));s=action(w,s,'next');
  }
 }
 assert.equal(s.phase,'acquired');return s;
}
test('saved acquisition survives reload; delayed task is separately linked and cannot be replayed',()=>{
 const f=fixture(),w=f.w,scores=w.snapshot().scores;
 const {id:phys}=w.execute('physiology.record',{contextId:'self',reports:{sleepiness:'level_3'},timing:{},glucose:null,consent:true});
 const link={version:'pre-task-link.1',momentId:null,physiologyId:phys};
 let s=acquire(w,{preTaskLink:link});
 f.fail();assert.throws(()=>w.execute('learning.finish',{sessionId:s.id,consent:true}),/quota/);f.recover();
 const r=w.execute('learning.finish',{sessionId:s.id,consent:true});assert.equal(r.status,'waiting');assert.equal(r.acquisitionPreTask.status,'explicit_pre_task_link');
 assert.equal(w.execute('cognition.performance',{processId:'learning'}).attemptCount,1);
 assert.equal(w.execute('cognition.performance',{processId:'long-term-memory'}).attemptCount,0);
 assert.throws(()=>w.execute('learning.resume',{id:r.id,administration:admin,confirmed:true}));
 f.time(later);const reloaded=f.reload();
 f.fail();assert.throws(()=>reloaded.execute('learning.resume',{id:r.id,administration:admin,confirmed:true,preTaskLink:link}),/quota/);f.recover();
 assert.equal(reloaded.execute('learning.history').records[0].status,'available');
 s=reloaded.execute('learning.resume',{id:r.id,administration:admin,confirmed:true,preTaskLink:link});
 for(let i=0;i<12;i++)s=action(reloaded,s,'answer',null);
 assert.equal(s.phase,'complete');
 const done=reloaded.execute('learning.finish',{sessionId:s.id,consent:true});assert.equal(done.status,'complete');assert.equal(done.delayedPreTask.status,'explicit_pre_task_link');assert.equal(done.summary.delayed.recall.correct,0);assert.equal(done.summary.delayed.intervalMs,600000);
 const p=reloaded.execute('export.portable',{mode:'cognitive',confirmed:true});
 const delayed=p.cognitiveProcesses.find(x=>x.id==='long-term-memory').groups[0];
 assert.equal(delayed.delayBand,'5-29_minutes');assert.deepEqual(delayed.metrics.map(x=>x.observedRange),[[0,0],[0,0]]);
 assert.equal(p.cognitiveProcesses.find(x=>x.id==='learning').groups[0].metrics.length,3);
 assert.ok(!JSON.stringify(p).includes('velvet'));assert.ok(!JSON.stringify(p).includes(phys));
 assert.deepEqual(reloaded.snapshot().scores,scores);
 assert.ok(reloaded.execute('export.raw',{confirmed:true}).learningRecords[0].delayed);
 assert.throws(()=>reloaded.execute('learning.resume',{id:r.id,administration:admin,confirmed:true}));
});
test('interrupted delayed exposure never counts as a low score or fresh retry',()=>{
 const f=fixture(),w=f.w,s=acquire(w);
 const r=w.execute('learning.finish',{sessionId:s.id,consent:true});f.time(later);
 const started=w.execute('learning.resume',{id:r.id,administration:admin,confirmed:true});
 w.execute('learning.cancel',{sessionId:started.id,confirmed:true});
 const again=f.reload();assert.equal(again.execute('learning.history').records[0].status,'exposed_incomplete');
 assert.equal(again.execute('cognition.performance',{processId:'long-term-memory'}).attemptCount,0);
 assert.throws(()=>again.execute('learning.resume',{id:r.id,administration:admin,confirmed:true}));
 const first=again.snapshot().activeProfile.id;again.execute('profiles.create',{name:'B'});
 assert.deepEqual(again.execute('learning.history').records,[]);
 again.execute('profiles.switch',{id:first});again.execute('learning.delete',{id:r.id,confirmed:true});assert.equal(again.execute('learning.history').records.length,0);
});
