import test from 'node:test';
import assert from 'node:assert/strict';
import {createLearningPlan,isLearningPlan,createLearningSession,learningView,advanceLearning,finishLearning,resumeLearningSession,isLearningRecord,summarizeLearning,MIN_DELAY_MS} from '../src/domain/paired-associate-learning.js';
const at='2026-12-08T10:00:00Z',acquired='2026-12-08T10:05:00Z',later='2026-12-08T10:10:00Z';
const action=(s,type,response)=>advanceLearning(s,{token:learningView(s).token,type,response});
function acquisition(){
 let s=createLearningSession({id:'a',formId:'form-a',startedAt:at,random:()=>0.5});
 for(let r=0;r<3;r++){
 const known=Object.fromEntries(learningView(s).pairs.map(p=>[p.cue,p.target]));
 s=action(s,'next');
 for(let i=0;i<6;i++){
 const v=learningView(s);assert.equal(v.target,undefined);assert.equal(v.choices,undefined);
 const old=s;s=action(s,'answer',r===0?null:known[v.cue]);assert.throws(()=>advanceLearning(s,{token:learningView(old).token,type:'answer',response:null}));
 assert.equal(learningView(s).target,known[v.cue]);s=action(s,'next');
 }}
 assert.equal(s.phase,'acquired');assert.throws(()=>finishLearning(s,{recordedAt:acquired,consent:false}));
 return finishLearning(s,{recordedAt:acquired,consent:true});
}
test('forms preserve exact unique pairs, options and independent order permutations',()=>{
 for(const id of ['form-a','form-b']){const p=createLearningPlan(id,()=>0.5);assert.ok(isLearningPlan(p));assert.equal(p.pairs.length,6);assert.ok(p.pairs.every(x=>x.choices.length===4));assert.equal(isLearningPlan({...p,recallOrder:Array(6).fill(p.pairs[0].cue)}),false)}
});
test('acquisition is separately persistable and incomplete delayed data never count as failure',()=>{
 const r=acquisition();assert.ok(isLearningRecord(r));assert.equal(r.delayed,null);assert.deepEqual(summarizeLearning(r).rounds.map(x=>x.correct),[0,6,6]);assert.equal(summarizeLearning(r).delayed,null);
 assert.throws(()=>resumeLearningSession(r,'2026-12-08T10:09:59Z'));
});
test('delayed recall precedes recognition without feedback and keeps exact interval',()=>{
 const r=acquisition();let s=resumeLearningSession(r,later);
 const known=Object.fromEntries(r.plan.pairs.map(p=>[p.cue,p.target]));
 for(let i=0;i<6;i++){const v=learningView(s);assert.equal(v.target,undefined);assert.equal(v.choices,undefined);s=action(s,'answer',null)}
 for(let i=0;i<6;i++){const v=learningView(s);assert.equal(v.target,undefined);assert.throws(()=>action(s,'answer','invalid'));s=action(s,'answer',known[v.cue])}
 const done=finishLearning(s,{recordedAt:'2026-12-08T10:12:00Z',consent:true});assert.ok(isLearningRecord(done));assert.deepEqual(summarizeLearning(done).delayed,{intervalMs:MIN_DELAY_MS,recall:{correct:0,omitted:6,total:6},recognition:{correct:6,omitted:0,total:6}});assert.throws(()=>resumeLearningSession(done,later));
});
