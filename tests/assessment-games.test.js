import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {executeGame,generateMemory,nextMemoryLoad,scoreMemory} from '../src/application/assessment-games.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
const ids=['game.describe-measurement','game.review-evidence','game.memory-garden.score','game.fireflies.score','game.memory-garden.generate','game.memory-garden.next-load'];
test('implemented draft game operations replay independently authored expected cases',()=>{
 let count=0;
 for(const id of ids){const c=model.capabilities.find(x=>x.id===id);assert.ok(c);for(const s of c.scenarios){assert.deepEqual({[c.output[0].name]:executeGame({capabilityId:id,input:s.input})},s.expected,id+' '+s.name);count++}}
 assert.equal(count,20);
});
test('bounded deterministic generation is unique and reproducible across many seeds',()=>{
 for(const gridSize of [3,4,5])for(let seed=0;seed<128;seed++){const r={gridSize,objectCount:8,exposureMs:2000,seed};const c=generateMemory(r);assert.deepEqual(c,generateMemory(r));assert.equal(new Set(c.targetCells).size,8);assert.ok(c.targetCells.every(i=>i>=0&&i<gridSize**2));assert.equal(c.generatorRevision,'mg.shuffle.2')}
 assert.throws(()=>generateMemory({gridSize:2,objectCount:4,exposureMs:3000,seed:0}));
 assert.throws(()=>generateMemory({gridSize:3,objectCount:4,exposureMs:3000,seed:-1}));
 assert.equal(scoreMemory({cellCount:9,targetCells:[1],selectedCells:[9]}).status,'rejected');
 assert.throws(()=>nextMemoryLoad({objectCount:4,hits:3,misses:2,falseSelections:0}));
});
test('higher load stays within the requested grid and preserves untargeted older callers',()=>{
 const r={gridSize:5,objectCount:12,exposureMs:2000,seed:0};
 assert.equal(new Set(generateMemory(r).targetCells).size,12);
 assert.throws(()=>generateMemory({...r,gridSize:4}));
 assert.throws(()=>generateMemory({...r,gridSize:3,objectCount:9}));
 assert.throws(()=>generateMemory({...r,objectCount:13}));
 assert.throws(()=>nextMemoryLoad({gridSize:3,objectCount:8,hits:7,misses:1,falseSelections:2}));
 assert.throws(()=>nextMemoryLoad({gridSize:'5',objectCount:8,hits:8,misses:0,falseSelections:0}));
 assert.throws(()=>nextMemoryLoad({objectCount:9,hits:9,misses:0,falseSelections:0}));
 assert.deepEqual(nextMemoryLoad({gridSize:5,objectCount:12,hits:6,misses:6,falseSelections:0}),{objectCount:11,reason:'fewer'});
});
test('target positions do not systematically favour one side of the board',()=>{
 for(const gridSize of [3,4,5]){
  const counts=Array(gridSize**2).fill(0),runs=65536,objectCount=2;
  for(let seed=0;seed<runs;seed++)for(const cell of generateMemory({gridSize,objectCount,exposureMs:2000,seed}).targetCells)counts[cell]++;
  const mean=runs*objectCount/counts.length;
  for(const [cell,count] of counts.entries())assert.ok(Math.abs(count-mean)<mean*0.08,`Grid ${gridSize}, cell ${cell}: ${count} vs ${mean}`);
 }
});
test('all game operations are local read-only and do not write an observation or profile',()=>{
 const bytes=new Map();let seq=0;const w=createLocalWorkspace({repository:createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)}),initialName:'A',newProfileId:()=> 'synthetic-'+(++seq),clock:()=> '2026-01-01T10:00:00.000Z'});
 const before=w.snapshot(),rev=w.revision();
 for(const id of ids){assert.ok(w.describe().some(c=>c.id===id));const c=model.capabilities.find(x=>x.id===id);for(const s of c.scenarios)w.execute(id,s.input)}
 assert.equal(w.revision(),rev);assert.deepEqual(w.snapshot(),before);
});
