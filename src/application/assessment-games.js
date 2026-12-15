import {generateFireflies,classifyFirefly} from '../domain/fireflies.js';
/** First experimental game slice. Pure local operations, no storage or browser timing. */
import {describeShapeRecall,generateShapeRecall,scoreShapeRecall} from '../domain/shape-location-recall.js';
import {validateContractInput} from './record-commands.js';
const isObject=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const exact=(x,keys)=>isObject(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const string=x=>typeof x==='string'&&x.length>0;
const modes=['recreation','reference','adaptive','experiment'];
const specs={
 'memory-garden':{family:'memory-garden',revision:'memory-garden.design.1',targets:['visuospatial recall accuracy','encoding opportunity','retention','interference sensitivity'],otherDemands:['visual discrimination','instruction comprehension','motor input','familiarity','attention and current state'],parameters:['grid size','object count','presentation duration','retention delay','interference condition'],alternatives:['non-colour-only shapes','larger targets','keyboard input','reduced motion','auditory alternative as separate protocol'],observations:['hits','false selections','misses','exact recall','actual timing','known exposure'],validationStatus:'experimental'},
 fireflies:{family:'fireflies',revision:'fireflies.design.1',targets:['response timing','selective attention','response withholding','rule switching'],otherDemands:['visual discrimination','motor speed','device latency','instruction comprehension','fatigue and familiarity'],parameters:['target frequency','distractors','response window','rule complexity','switch frequency','stimulus interval'],alternatives:['non-colour-only targets','larger targets','keyboard input','reduced motion','untimed alternative as separate protocol'],observations:['hits','misses','false alarms','correct withholds','early responses','late responses','correct latency distribution'],validationStatus:'experimental'}
};
const rejectedMemory=()=>({status:'rejected',targets:null,hits:null,falseSelections:null,misses:null,exact:null});
export function scoreMemory(round){
 if(!exact(round,['cellCount','targetCells','selectedCells'])||!integer(round.cellCount,1,10000))return rejectedMemory();
 const valid=x=>Array.isArray(x)&&x.length<=round.cellCount&&new Set(x).size===x.length&&x.every(i=>integer(i,0,round.cellCount-1));
 if(!valid(round.targetCells)||!round.targetCells.length||!valid(round.selectedCells))return rejectedMemory();
 const target=new Set(round.targetCells),hits=round.selectedCells.filter(i=>target.has(i)).length,falseSelections=round.selectedCells.length-hits,misses=target.size-hits;
 return {status:'scored',targets:target.size,hits,falseSelections,misses,exact:!falseSelections&&!misses};
}
const rejectedFly=()=>({status:'rejected',targetTrials:null,nonTargetTrials:null,hits:null,misses:null,falseAlarms:null,correctWithholds:null,earlyResponses:null,lateResponses:null,correctLatencyMs:[]});
export function scoreFireflies(trialSet){
 if(!exact(trialSet,['trials'])||!Array.isArray(trialSet.trials)||!trialSet.trials.length||trialSet.trials.length>10000)return rejectedFly();
 const result={status:'scored',targetTrials:0,nonTargetTrials:0,hits:0,misses:0,falseAlarms:0,correctWithholds:0,earlyResponses:0,lateResponses:0,correctLatencyMs:[]};
 for(const t of trialSet.trials){
  if(!exact(t,['target','response','latencyMs'])||typeof t.target!=='boolean'||!['correct-window','none','early','late'].includes(t.response))return rejectedFly();
  if(t.response==='correct-window'?!(typeof t.latencyMs==='number'&&Number.isFinite(t.latencyMs)&&t.latencyMs>=0):t.latencyMs!==null)return rejectedFly();
  result[t.target?'targetTrials':'nonTargetTrials']++;
  if(t.response==='early')result.earlyResponses++;
  else if(t.response==='late')result.lateResponses++;
  else if(t.response==='none')result[t.target?'misses':'correctWithholds']++;
  else if(t.target){result.hits++;result.correctLatencyMs.push(t.latencyMs)}
  else result.falseAlarms++;
 }
 return result;
}
export function reviewEvidence(r){
 const keys=['completed','protocolValid','interrupted','acceptedConfiguration','measurementConsent','configurationMode','configurationChanged'];
 if(!exact(r,keys)||!modes.includes(r.configurationMode)||keys.filter(k=>k!=='configurationMode').some(k=>typeof r[k]!=='boolean'))throw TypeError('Invalid eligibility request');
 const out=(status,reason)=>({status,reason,modelEstimateAllowed:false});
 if(r.configurationMode==='recreation')return out('recreation-only','recreation');
 if(!r.measurementConsent)return out('withheld','no-consent');
 if(r.configurationChanged)return out('withheld','changed-configuration');
 if(!r.completed||!r.protocolValid||r.interrupted||!r.acceptedConfiguration)return out('withheld','invalid-or-incomplete');
 return out('eligible-exploratory','eligible');
}
const memoryLimits=Object.freeze({3:8,4:10,5:12});
export const memoryLoadLimit=size=>[3,4,5].includes(size)?memoryLimits[size]:null;
export function generateMemory(r){
 if(!exact(r,['gridSize','objectCount','exposureMs','seed'])||!memoryLoadLimit(r.gridSize)||!integer(r.objectCount,2,memoryLoadLimit(r.gridSize))||!integer(r.exposureMs,2000,8000)||!integer(r.seed,0,4294967295))throw RangeError('Invalid challenge conditions');
 let state=r.seed;
 // Mix all 32 bits before drawing a bounded index. The former LCG leaked
 // low-bit correlations into the shuffle, notably on even-sized grids.
 const draw=()=>{
  state=(state+0x9e3779b9)>>>0;
  let x=state;
  x=Math.imul(x^(x>>>16),0x85ebca6b);
  x=Math.imul(x^(x>>>13),0xc2b2ae35);
  return (x^(x>>>16))>>>0;
 };
 const indices=Array.from({length:r.gridSize**2},(_,i)=>i);
 for(let i=indices.length-1;i>0;i--){
  const span=i+1,limit=0x100000000-(0x100000000%span);
  let sample;do{sample=draw()}while(sample>=limit);
  const j=sample%span;
  [indices[i],indices[j]]=[indices[j],indices[i]];
 }
 return {...r,generatorRevision:'mg.shuffle.2',targetCells:indices.slice(0,r.objectCount).sort((a,b)=>a-b)};
}
/** Reproduce an already-saved challenge with its original generator, never as new play. */
export function replayMemoryChallenge(request, revision){
 if(revision==='mg.shuffle.2')return generateMemory(request);
 if(revision!=='mg.shuffle.1'||!exact(request,['gridSize','objectCount','exposureMs','seed'])||
    !memoryLoadLimit(request.gridSize)||!integer(request.objectCount,2,8)||
    !integer(request.exposureMs,2000,8000)||!integer(request.seed,0,4294967295))throw RangeError('Unsupported original challenge');
 let state=request.seed;
 const indices=Array.from({length:request.gridSize**2},(_,i)=>i);
 for(let i=indices.length-1;i>0;i--){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  const j=state%(i+1);
  [indices[i],indices[j]]=[indices[j],indices[i]];
 }
 return {...request,generatorRevision:revision,targetCells:indices.slice(0,request.objectCount).sort((a,b)=>a-b)};
}
export function nextMemoryLoad(r){
 const keys=['objectCount','hits','falseSelections','misses'];
 const gridSpecified=isObject(r)&&Object.hasOwn(r,'gridSize');
 const limit=gridSpecified?memoryLoadLimit(r.gridSize):8;
 const cells=gridSpecified&&limit?r.gridSize**2:25;
 if(!exact(r,gridSpecified?[...keys,'gridSize']:keys)||!limit||!integer(r.objectCount,2,limit)||!integer(r.hits,0,r.objectCount)||!integer(r.misses,0,r.objectCount)||!integer(r.falseSelections,0,cells-r.objectCount)||r.hits+r.misses!==r.objectCount)throw RangeError('Invalid round counts');
 const n=r.objectCount,objectCount=r.hits===n&&!r.falseSelections?Math.min(limit,n+1):r.hits*2<=n?Math.max(2,n-1):n;
 return {objectCount,reason:objectCount>n?'more':objectCount<n?'fewer':'same'};
}
const handlers={
 'game.describe-measurement':['request',r=>{if(!exact(r,['family'])||!Object.hasOwn(specs,r.family))throw RangeError('Game specification not available in this slice');return structuredClone(specs[r.family])}],
 'game.review-evidence':['request',reviewEvidence],
 'game.memory-garden.score':['round',scoreMemory],
 'game.fireflies.score':['trialSet',scoreFireflies],
 'game.fireflies.generate':['settings',generateFireflies],
 'game.fireflies.classify':['request',classifyFirefly],
 'game.memory-garden.generate':['request',generateMemory],
 'game.memory-garden.next-load':['request',nextMemoryLoad],
 'game.shape-location.generate':['settings',generateShapeRecall],
 'game.shape-location.score':['attempt',scoreShapeRecall]
};
const operation=(id,port)=>({id,version:['game.memory-garden.generate','game.memory-garden.next-load'].includes(id)?'1.1.0':'1.0.0',kind:'query',label:id,description:'Experimental game operation; no storage or ability estimate',input:{type:'object',properties:{[port]:{type:'object'}},required:[port],additionalProperties:false},output:{type:'object',description:'Task-specific result'},interaction:{sideEffects:false,requiresConfirmation:false},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:false},errors:['invalid_input']});
const describeShapeOperation={...operation('game.shape-location.describe','settings'),label:'Describe shape and location recall',input:{type:'object',properties:{},additionalProperties:false}};
export const GAME_OPERATIONS=Object.freeze([...Object.entries(handlers).map(([id,[port]])=>operation(id,port)),describeShapeOperation]);
export function executeGame({capabilityId,input}){
 const contract=GAME_OPERATIONS.find(c=>c.id===capabilityId);
 if(!contract)throw RangeError('Unknown game operation');
 validateContractInput(contract,input);
 if(capabilityId===describeShapeOperation.id){
  if(!exact(input,[]))throw RangeError('This descriptor does not take input.');
  return describeShapeRecall();
 }
 const [port,handler]=handlers[capabilityId];return handler(input[port]);
}
