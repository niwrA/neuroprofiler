import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPatternTransferPlan, scorePatternTransfer } from '../src/domain/pattern-transfer.js';
import { createPatternTransferController } from '../src/application/pattern-transfer-session.js';

const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
const c=model.capabilities.find(c=>c.id==='game.pattern-transfer.score');
const prefix='game.pattern-transfer.';
const start={confirmed:true};
const scope='synthetic-profile';

test('independent portable case separates discovery, application and transfer',()=>{
 for(const example of c.scenarios){
  assert.deepEqual({outcome:scorePatternTransfer(example.input.request)},example.expected,example.name);
 }
 const answer=c.scenarios[0].input.request;
 assert.throws(()=>scorePatternTransfer({...answer,seed:-1}),/Invalid/);
 assert.throws(()=>scorePatternTransfer({...answer,answers:{...answer.answers,apply:[]}}),/Incomplete/);
 assert.throws(()=>scorePatternTransfer({...answer,answers:{...answer.answers,transfer:Array(4)}}),/Incomplete/);
 assert.throws(()=>scorePatternTransfer({...answer,answers:{...answer.answers,discover:null}}),/Incomplete/);
});

test('each surface represents all four feature categories and the labelled examples identify exactly one rule',()=>{
 const category=({left,right})=>String(Number(left.cue===right.cue))+String(Number(left.amount===right.amount));
 const modelMatch={
  shape:c=>c[0]==='1',quantity:c=>c[1]==='1',both:c=>c==='11',one:c=>c==='10'||c==='01',
 };
 const rules=new Set();
 for(let seed=0;seed<128;seed++){
  const p=createPatternTransferPlan(seed);
  assert.deepEqual(p,createPatternTransferPlan(seed));
  rules.add(p.rule);
  assert.deepEqual(Object.keys(modelMatch).filter(rule=>p.examples.every(e=>modelMatch[rule](category(e.pair))===e.match)),[p.rule]);
  for(const [items,surface] of [[p.examples.map(e=>e.pair),'models'],[p.apply,'cards'],[p.transfer,'routes']]){
   assert.ok(items.every(item=>item.surface===surface));assert.deepEqual(items.map(category).sort(),['00','01','10','11']);
  }
 }
 assert.equal(rules.size,4);
 assert.notDeepEqual(createPatternTransferPlan(0),createPatternTransferPlan(1));
});

test('session has no answer key/results until complete; rejects replay and discards on profile change',()=>{
 let seq=0;
 const ctrl=createPatternTransferController({random:()=>0,newId:()=>String(++seq)});
 const call=(cmd,input,id=scope)=>ctrl.execute(id,prefix+cmd,input);
 assert.throws(()=>call('start',{confirmed:false}),/Explicit confirmation/);
 let view=call('start',start);
 assert.ok(ctrl.hasActive());
 assert.equal(view.phase,'discover');assert.equal(view.examples.length,4);
 assert.ok(!('summary' in view)&&!('rule' in view)&&!('seed' in view));
 const first=view.token;
 view.examples[0].pair.left.cue='not-an-actual-symbol';
 assert.throws(()=>call('start',start),/End the current run/);
 assert.throws(()=>call('continue',{token:first}),/Not ready/);
 view=call('answer',{token:first,response:'both'});
 assert.equal(view.phase,'instruction');assert.ok(!('summary' in view));
 assert.throws(()=>call('answer',{token:first,response:'both'}),/Stale/);
 view=call('continue',{token:view.token});
 assert.throws(()=>call('answer',{token:view.token,response:'both'}),/Invalid response/);
 for(let i=0;i<4;i++){assert.equal(view.phase,'apply');assert.ok(!('summary' in view));view=call('answer',{token:view.token,response:'match'})}
 assert.equal(view.phase,'transition');
 view=call('continue',{token:view.token});
 for(let i=0;i<4;i++){assert.equal(view.phase,'transfer');assert.ok(!('summary' in view)&&!('ruleLabel' in view));view=call('answer',{token:view.token,response:'unsure'})}
 assert.equal(view.phase,'complete');assert.equal(ctrl.hasActive(),false);
 assert.deepEqual(view.summary,c.scenarios[0].expected.outcome);
 assert.throws(()=>call('answer',{token:view.token,response:'match'}),/Invalid response/);
 assert.throws(()=>call('cancel',{token:view.token,confirmed:true},'other-profile'),/Run unavailable/);
 assert.throws(()=>call('cancel',{token:view.token,confirmed:true}),/Run unavailable/);
 const fresh=call('start',start);assert.notEqual(fresh.token,first);
 assert.deepEqual(call('cancel',{token:fresh.token,confirmed:true}),{cancelled:true});
});
