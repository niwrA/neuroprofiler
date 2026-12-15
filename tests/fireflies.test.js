import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateFireflies,classifyFirefly} from '../src/domain/fireflies.js';
import {executeGame} from '../src/application/assessment-games.js';
const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
test('Fireflies independent workspace fixtures replay through public pure capabilities',()=>{
 for(const id of ['game.fireflies.generate','game.fireflies.classify','game.fireflies.score']){
  const c=model.capabilities.find(x=>x.id===id);assert.ok(c);
  for(const s of c.scenarios)assert.deepEqual({[c.output[0].name]:executeGame({capabilityId:id,input:s.input})},s.expected,s.name)
 }
});
test('bounded generator maintains both classes and independent conditions',()=>{
 for(let seed=0;seed<128;seed++)for(const targetCount of [4,6,8]){
  const settings={seed,targetCount,windowMs:800,size:'standard'},a=generateFireflies(settings),b=generateFireflies({...settings,windowMs:2500,size:'large'});
  assert.equal(a.trials.length,12);assert.equal(a.trials.filter(t=>t.target).length,targetCount);assert.ok(a.trials.every(t=>t.waitMs>=600&&t.waitMs<=1100));assert.deepEqual(a.trials,b.trials);assert.deepEqual(a,generateFireflies(settings));
 }
 assert.throws(()=>generateFireflies({seed:0,targetCount:12,windowMs:800,size:'large'}));
});
test('invalid and ambiguous timing is refused',()=>{
 for(const elapsedMs of [-1,NaN,Infinity,'10'])assert.throws(()=>classifyFirefly({target:true,windowMs:800,firstResponse:{phase:'signal',elapsedMs}}));
 assert.throws(()=>classifyFirefly({target:true,windowMs:800,firstResponse:{phase:'unknown',elapsedMs:1}}));
 assert.deepEqual(classifyFirefly({target:true,windowMs:800,firstResponse:{phase:'signal',elapsedMs:800.1}}),{target:true,response:'late',latencyMs:null});
});
