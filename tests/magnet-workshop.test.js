import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialMagnetBoard,listMagnetLevels,magnetFieldGeometry,pulseMagnetBoard,replayMagnetLevel,stepMagnetBoard} from '../src/domain/magnet-workshop.js';
import {executeMagnet,MAGNET_OPERATIONS} from '../src/application/magnet-workshop.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';

const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
const dirs={n:'north',e:'east',s:'south',w:'west'};
const re=(id,path)=>replayMagnetLevel(id,Array.from(path,c=>dirs[c]));
test('magnet capabilities independently replay the portable functional cases',()=>{
 let count=0;
 for(const {id} of MAGNET_OPERATIONS){
  const c=model.capabilities.find(x=>x.id===id);assert.ok(c);
  for(const s of c.scenarios){assert.deepEqual({[c.output[0].name]:executeMagnet({capabilityId:id,input:s.input})},s.expected);count++;}
 }
 assert.equal(count,2);
});
test('all puzzles have a deterministic witnessed solution, including the multi-step final board',()=>{
 const paths=['e','neswsee','e','eee','ee','ee','wwwwsssennwnee','neseswnws','ssseenwswnennwswsessww'];
 for(const [i,l] of listMagnetLevels().levels.entries()){
  const won=re(l.id,paths[i]);assert.equal(won.board.won,true,l.id);
  assert.deepEqual(won,re(l.id,paths[i]));
  assert.equal(won.board.moves,paths[i].length);
  assert.equal(re(l.id,paths[i].slice(0,-1)).board.won,false,l.id);
  assert.equal(re(l.id,paths[i]+'n').last.reason,'level-complete');
 }
 assert.equal(re('the-switchyard',paths.at(-1)).board.pushes,7);
});
test('walking does not pulse; blocked pushes are immutable; invalid histories are refused',()=>{
 const b=initialMagnetBoard('the-long-reach'),walk=stepMagnetBoard(b,'east');
 assert.equal(walk.reason,'walk');assert.deepEqual(walk.board.pieces,b.pieces);
 assert.deepEqual(walk.events,{pivots:[],movements:[]});
 const blocked=stepMagnetBoard(b,'west');assert.equal(blocked.accepted,false);assert.equal(blocked.board,b);
 const imm=stepMagnetBoard({...b,player:29},'east');assert.equal(imm.reason,'fixed');
 assert.throws(()=>re('not-a-level',''),RangeError);
 assert.throws(()=>replayMagnetLevel('like-poles',new Array(1)),RangeError);
 assert.throws(()=>re('like-poles','x'),RangeError);assert.throws(()=>re('like-poles','n'.repeat(401)),RangeError);
 assert.throws(()=>executeMagnet({capabilityId:MAGNET_OPERATIONS[0].id,input:{profileId:'not-an-input'}}),/Unexpected input/);
});
const box=(id,cell,kind='steel')=>({id,cell,kind});
const magnet=(id,cell,facing,range,extra={})=>({id,cell,kind:'magnet',facing,range,...extra});
const pulse=(pieces,extra={})=>pulseMagnetBoard({width:7,height:7,walls:[],player:0,pieces,...extra});
test('polarity, range and insulation change the exact direction of a pulse',()=>{
 const start=re('like-poles','e');
 assert.deepEqual(start.last.events.movements,[{id:'piece-3',from:20,to:19}]); // plus meets plus; slider repels to the left
 const pieces=[magnet('A',20,'west',3,{fixed:true}),magnet('B',17,'west',2)];
 assert.deepEqual(pulse(pieces).events.movements,[{id:'B',from:17,to:18}]); // opposite-facing contact poles attract
 assert.deepEqual(pulse([pieces[0],{...pieces[1],facing:'north'}]).events.movements,[]);
 assert.deepEqual(pulse([...pieces,box('insulator',18,'plastic')]).events.movements,[]);
 assert.deepEqual(pulse(pieces,{walls:[18]}).events.movements,[]);
 assert.deepEqual(pulse([{...pieces[0],range:2},pieces[1]]).events.movements,[]);
});
test('pivots respect line of sight, nearest target and ties',()=>{
 const p=magnet('pivot',17,'south',3,{fixed:true,pivot:true});
 const north=magnet('N',3,'east',2,{fixed:true}),east=magnet('E',19,'north',1,{fixed:true});
 assert.deepEqual(pulse([p,north,east]).events.pivots,[]);
 assert.deepEqual(pulse([p,north,east,box('block',18,'plastic')]).events.pivots,[{id:'pivot',facing:'north'}]);
 assert.deepEqual(pulse([p,north,{...east,cell:18}]).events.pivots,[{id:'pivot',facing:'east'}]);
});
test('shared destinations and balanced forces cannot create overlapping or different results',()=>{
 const source=magnet('A',18,'west',3,{fixed:true}),other=magnet('B',30,'north',3,{fixed:true});
 const x=box('x',15),y=box('y',9);
 const one=pulse([source,other,x]);assert.deepEqual(one.events.movements,[{id:'x',from:15,to:16}]);
 const contested=pulse([source,other,x,y]);assert.deepEqual(contested.events.movements,[]);
 const rev=pulse([y,x,other,source]);assert.deepEqual(rev.events.movements,[]);
 const opposed=pulse([magnet('W',14,'east',3,{fixed:true}),source,box('z',16)]);
 assert.deepEqual(opposed.events.movements,[]);
});
test('local workspace advertises the game but neither capability writes a profile or observation',()=>{
 const bytes=new Map();let seq=0;
 const w=createLocalWorkspace({repository:createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)}),initialName:'A',newProfileId:()=> 'synthetic-'+(++seq),clock:()=> '2026-01-01T10:00:00.000Z'});
 const before=w.snapshot(),rev=w.revision(),initialBytes=[...bytes];
 for(const c of MAGNET_OPERATIONS)assert.ok(w.describe().some(x=>x.id===c.id));
 assert.equal(w.execute(MAGNET_OPERATIONS[0].id,{}).levels.length,9);
 assert.equal(w.execute(MAGNET_OPERATIONS[1].id,{request:{levelId:'like-poles',inputs:['east','east']}}).board.won,true);
 assert.equal(w.revision(),rev);assert.deepEqual(w.snapshot(),before);assert.deepEqual([...bytes],initialBytes);
});

test('field markers show the same stops as the simulation without changing the board',()=>{
 const board=initialMagnetBoard('screen-door');
 const snapshot=structuredClone(board),rays=magnetFieldGeometry(board);
 assert.deepEqual(board,snapshot);
 assert.equal(rays.length,4);
 const toy={width:6,height:6,walls:[9],player:1,pieces:[magnet('A',8,'east',3),box('screen',6,'plastic')]};
 assert.deepEqual(magnetFieldGeometry(toy),[
  {source:'A',origin:8,direction:'east',pole:'plus',cells:[],stop:9,blocker:'wall'},
  {source:'A',origin:8,direction:'west',pole:'minus',cells:[7,6],stop:6,blocker:'plastic'}
 ]);
 assert.deepEqual(pulseMagnetBoard(toy).events.movements,[]);
});
