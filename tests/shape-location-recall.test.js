import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateShapeRecall,scoreShapeRecall,createShapeRecallSession} from '../src/domain/shape-location-recall.js';
import {executeGame} from '../src/application/assessment-games.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';

const settings={variant:'pixels',gridSize:5,pieceCount:8,shapeCount:2,exposureMs:2500,seed:0};
const execute=(capabilityId,input)=>executeGame({capabilityId,input});
const specification=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));

test('shape recall replay matches independently specified examples',()=>{
 const caps=specification.capabilities.filter(c=>c.id.startsWith('game.shape-location.'));
 assert.equal(caps.length,3);
 for(const capability of caps) for(const scenario of capability.scenarios)
  assert.deepEqual({[capability.output[0].name]:execute(capability.id,scenario.input)},scenario.expected);
});
test('reciprocal pairs are disjoint, do not imply intent, and omissions stay distinct',()=>{
 const result=scoreShapeRecall({settings,placements:[{cell:2,shape:'square'},{cell:6,shape:'square'},{cell:8,shape:'circle'},{cell:24,shape:'square'}]});
 assert.deepEqual([result.locations,result.matches,result.substitutions,result.reciprocalPairs,result.otherSubstitutions,result.extras,result.omissions],[3,0,3,1,1,1,5]);
 const blank=scoreShapeRecall({settings,placements:[]});
 assert.deepEqual([blank.matches,blank.extras,blank.omissions],[0,0,8]);
 for(const placements of [null,[null],[{cell:25,shape:'circle'}],[{cell:0,shape:'triangle'}],[{cell:'0',shape:'circle'}],[{cell:0,shape:'circle'},{cell:0,shape:'square'}]])assert.throws(()=>scoreShapeRecall({settings,placements}),/Invalid shape recall response/);
 assert.throws(()=>generateShapeRecall({...settings,variant:'__proto__'}));
 assert.throws(()=>generateShapeRecall({...settings,pieceCount:12}));
 assert.throws(()=>execute('game.shape-location.describe',{extra:true}));
});
test('scattered boards keep distinct cells and balanced symbol loads at higher settings',()=>{
 const request={...settings,variant:'scattered',gridSize:6,pieceCount:10,shapeCount:3};
 for(let seed=0;seed<256;seed++){
  const input={...request,seed},board=generateShapeRecall(input);
  assert.deepEqual(board,generateShapeRecall(input));
  assert.equal(new Set(board.targets.map(p=>p.cell)).size,10);
  assert.ok(board.targets.every(t=>t.cell>=0&&t.cell<36));
  const counts=Object.values(Object.groupBy(board.targets,p=>p.shape)).map(values=>values.length);
  assert.equal(counts.length,3);
  assert.ok(Math.max(...counts)-Math.min(...counts)<=1);
 }
 const opaque=new Set(Array.from({length:24},(_,seed)=>JSON.stringify(generateShapeRecall({...settings,seed}).targets)));
 assert.ok(opaque.size>=15);
});
test('session conceals the source and reopens it only after committing once',()=>{
 const session=createShapeRecallSession(execute);
 assert.deepEqual(session.snapshot(),{phase:'setup'});
 assert.throws(()=>session.finish());
 const preview=session.start(settings);
 assert.equal(preview.targets.length,8);
 assert.equal(Object.hasOwn(preview.settings,'seed'),false);
 preview.targets[0].shape='diamond';
 const recall=session.conceal();
 assert.equal(Object.hasOwn(recall,'targets'),false);
 assert.throws(()=>session.place(2));
 session.select('circle');
 session.place(2);
 session.place(6);
 session.select('erase');
 assert.deepEqual(session.place(6).placements,[{cell:2,shape:'circle'}]);
 const finished=session.finish();
 assert.equal(finished.targets[0].shape,'circle');
 assert.equal(finished.outcome.matches,1);
 assert.throws(()=>session.finish());
 assert.throws(()=>session.place(3));
 assert.deepEqual(session.reset(),{phase:'setup'});
 assert.throws(()=>session.conceal());
});
test('workspace shape queries are discoverable and leave the profile unchanged',()=>{
 const data=new Map();
 const w=createLocalWorkspace({repository:createLocalProfileRepository({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}),initialName:'Synthetic owner',newProfileId:()=> 'synthetic',clock:()=> '2026-01-01T10:00:00.000Z'});
 const before=w.snapshot(),revision=w.revision(),bytes=[...data];
 for(const c of specification.capabilities.filter(cap=>cap.id.startsWith('game.shape-location.'))){
  assert.ok(w.describe().some(operation=>operation.id===c.id));
  for(const s of c.scenarios)w.execute(c.id,s.input);
 }
 assert.deepEqual(w.snapshot(),before);
 assert.equal(w.revision(),revision);
 assert.deepEqual([...data],bytes);
});
