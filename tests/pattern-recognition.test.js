import test from 'node:test';
import assert from 'node:assert/strict';
import {RULES,createPatternPlan,ruleMatches,isPatternRecord,summarizePattern,loadPatternRecords} from '../src/domain/pattern-recognition.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-07T10:00:00.000Z',admin={renderer:'vue-feature-rule-v1',responseMethod:'keyboard'};
test('labelled examples identify exactly one candidate, and application is balanced and materially novel',()=>{
 for(let seed=1;seed<20;seed++){let n=seed;const random=()=>{n=(n*48271)%2147483647;return n/2147483647};const plan=createPatternPlan(random);assert.equal(plan.length,2);assert.notEqual(plan[0].ruleId,plan[1].ruleId);
 for(const b of plan){const candidates=RULES.filter(r=>b.examples.every(e=>ruleMatches(r.id,e.pair)===e.match));assert.deepEqual(candidates.map(r=>r.id),[b.ruleId]);assert.equal(b.items.length,6);assert.equal(b.items.filter(p=>ruleMatches(b.ruleId,p)).length,3);assert.equal(new Set(b.items.map(p=>JSON.stringify(p))).size,6);assert.ok(b.items.every(p=>p.left.quantity>=4&&p.right.quantity>=4&&['diamond','star','cross'].includes(p.left.shape)&&['diamond','star','cross'].includes(p.right.shape)));}}
});
function fixture(){let n=0,fail=false;const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)};const w=createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at});return {w,fail:()=>fail=true,recover:()=>fail=false}}
const answer=(w,s,response)=>w.execute('pattern.answer',{sessionId:s.id,token:s.token,response,elapsedMs:500});
const next=(w,s)=>w.execute('pattern.next',{sessionId:s.id,token:s.token});
function complete(w,extra={}){
 let s=w.execute('pattern.start',{administration:admin,confirmed:true,...extra});assert.equal(s.rule,undefined);assert.equal(s.pair,undefined);assert.throws(()=>w.execute('response.start',{variantId:'simple-visual.v1',administration:{},confirmed:true}));
 for(let i=0;i<2;i++){const old=s;s=answer(w,s,'uncertain');assert.throws(()=>answer(w,old,'shape'));assert.equal(s.phase,'instruction');const rule=s.rule.id;s=next(w,s);for(let j=0;j<6;j++){assert.equal(s.rule.id,rule);s=answer(w,s,'match')}if(i===0)s=next(w,s)}return s;
}
test('phase-specific scoring, uncertainty and answer disclosure are separate',()=>{
 const {w}=fixture(),s=complete(w);assert.equal(s.phase,'complete');assert.deepEqual(s.summary.identification,{correct:0,uncertain:2,total:2});assert.deepEqual(s.summary.application,{correct:6,uncertain:0,total:12});assert.equal(w.execute('pattern.history').records.length,0);
});
test('storage retry, links, raw export, profile scope and deletion',()=>{
 const f=fixture(),w=f.w,scores=w.snapshot().scores,{id}=w.execute('physiology.record',{contextId:'self',reports:{sleepiness:'level_3'},timing:{},glucose:null,consent:true});
 const s=complete(w,{preTaskLink:{version:'pre-task-link.1',momentId:null,physiologyId:id}});f.fail();assert.throws(()=>w.execute('pattern.finish',{sessionId:s.id,effort:'moderate',consent:true}),/quota/);f.recover();const result=w.execute('pattern.finish',{sessionId:s.id,effort:'moderate',consent:true});
 assert.deepEqual(w.snapshot().scores,scores);const r=w.execute('export.raw',{confirmed:true}).patternRecords[0];assert.ok(isPatternRecord(r));assert.equal(r.preTaskLink.physiologyId,id);assert.deepEqual(summarizePattern(r.blocks),result.summary);assert.ok(!('patternRecords' in w.execute('export.summary')));
 const q=()=>w.execute('cognition.performance',{processId:'pattern-recognition'});assert.equal(q().attemptCount,1);assert.equal(q().protocols[0].linkedCount,1);assert.equal(w.execute('workspace.summary').patternCount,1);assert.equal(w.execute('model.overview',{contextId:'all',topicId:'memory'}).coverage.unassignedTaskAttempts,1);
 const first=w.snapshot().activeProfile.id;w.execute('profiles.create',{name:'B'});assert.equal(q().attemptCount,0);w.execute('profiles.switch',{id:first});w.execute('physiology.delete',{id,confirmed:true});assert.equal(q().protocols[0].linkedCount,0);w.execute('pattern.delete',{id:result.id,confirmed:true});assert.equal(q().attemptCount,0);
});
test('reject malformed results, invalid responses and discard on profile switch',()=>{
 const {w}=fixture();assert.throws(()=>w.execute('pattern.start',{administration:{...admin,responseMethod:'invalid'},confirmed:true}));let s=w.execute('pattern.start',{administration:admin,confirmed:true});assert.throws(()=>answer(w,s,'match'));assert.throws(()=>w.execute('pattern.answer',{sessionId:s.id,token:s.token,response:'shape',elapsedMs:-1}));w.execute('pattern.cancel',{sessionId:s.id,confirmed:true});assert.equal(w.execute('pattern.history').records.length,0);
 s=complete(w);w.execute('pattern.finish',{sessionId:s.id,effort:'not_reported',consent:true});const r=w.execute('export.raw',{confirmed:true}).patternRecords[0],bad=JSON.parse(JSON.stringify(r));bad.blocks[0].examples[0].match=!bad.blocks[0].examples[0].match;assert.equal(isPatternRecord(bad),false);
 s=w.execute('pattern.start',{administration:admin,confirmed:true});w.execute('profiles.create',{name:'B'});assert.throws(()=>answer(w,s,'shape'));assert.equal(w.execute('pattern.history').records.length,0);
});

test('conflicting pattern IDs never choose an arbitrary saved result',()=>{
 const {w}=fixture(),s=complete(w);w.execute('pattern.finish',{sessionId:s.id,effort:'not_reported',consent:true});
 const [record]=w.execute('export.raw',{confirmed:true}).patternRecords;
 const other={...record,id:'other'};
 assert.deepEqual(loadPatternRecords({patternRecords:[record,{id:record.id},other]}),[other]);
 assert.deepEqual(loadPatternRecords({patternRecords:[record,record]}),[]);
});
