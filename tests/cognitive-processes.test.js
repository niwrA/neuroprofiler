import test from 'node:test';
import assert from 'node:assert/strict';
import {cognitiveDefinition,cognitivePerformance} from '../src/domain/cognitive-processes.js';
import {preTaskOptions,validatePreTaskLink,resolvePreTaskLink,LINK_VERSION} from '../src/domain/pre-task-context.js';
import {createMoment} from '../src/domain/individual-dynamics.js';
import {createPhysiologyRecord} from '../src/domain/physiological-regulation.js';
import {RECALL_LENGTHS,RECALL_VARIANTS,RECALL_VERSION,scoreRecallTrial,isRecallRecord} from '../src/domain/sequence-recall.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-07T10:00:00.000Z',before='2026-12-07T09:30:00.000Z';
const moment=createMoment({sessionId:'m',recordedAt:before,contextId:'work',activity:'thinking',answers:{fatigue:'level_4',stress:'level_2'},consent:true,note:'private extra note'});
const phys=createPhysiologyRecord({id:'p',recordedAt:before,contextId:'work',reports:{sleepiness:'level_4',hunger:'level_2'},timing:{sleepMinutes24h:390},glucose:null,consent:true});
const link={version:LINK_VERSION,momentId:'m',physiologyId:'p'};
const state={moments:[moment],physiologyRecords:[phys]};
function attempt(id,variant=RECALL_VARIANTS[0],method='keyboard',preTaskLink=undefined){return {id,instrumentId:variant.instrumentId,variantId:variant.id,version:RECALL_VERSION,startedAt:at,recordedAt:at,effort:'low',consent:true,administration:{renderer:'test',responseMethod:method,...(variant.modality==='auditory'?{voice:'local-en',language:'en-GB'}:{})},...(preTaskLink?{preTaskLink}:{}),trials:RECALL_LENGTHS.map((length,i)=>{const sequence=Array.from({length},(_,n)=>String(n+1)),response=variant.responseOrder==='reverse'?[...sequence].reverse():[...sequence];return {practice:i===0,sequence,response,...scoreRecallTrial(sequence,response,variant.responseOrder)}})}}
test('catalog distinguishes eleven processes and only existing protocols have task coverage',()=>{
 const d=cognitiveDefinition();assert.equal(d.processes.length,11);assert.equal(d.processes.filter(p=>p.availableProtocols.length).length,7);assert.equal(d.processes.find(p=>p.id==='processing-speed').measurementStatus,'partial_task_coverage');assert.equal(cognitivePerformance({}, {processId:'pattern-recognition'}).attemptCount,0);assert.throws(()=>cognitivePerformance({}, {processId:'bad'}));
});
test('links are explicitly selected, time bounded, unique, scoped to available source records and same setting',()=>{
 assert.equal(preTaskOptions(state,at).moments[0].minutesBefore,30);
 assert.deepEqual(validatePreTaskLink(state,link,at),link);
 assert.equal(resolvePreTaskLink(state,null,at).status,'not_linked');
 assert.throws(()=>validatePreTaskLink(state,link,'2026-12-07T11:00:00.000Z'));
 assert.throws(()=>validatePreTaskLink(state,link,'2026-12-07T09:00:00.000Z'));
 assert.throws(()=>validatePreTaskLink({...state,moments:[moment,moment]},link,at));
 assert.throws(()=>validatePreTaskLink({...state,physiologyRecords:[{...phys,contextId:'home'}]},link,at));
 assert.throws(()=>validatePreTaskLink({moments:[],physiologyRecords:[]},link,at));
 assert.ok(!JSON.stringify(preTaskOptions(state,at)).includes('private extra note'));
});
test('historical attempts stay unlinked, protocols stay separate and linked categories retain source count',()=>{
 const rows=[attempt('a'),attempt('b',RECALL_VARIANTS[0],'keyboard',link),attempt('c',RECALL_VARIANTS[0],'keyboard',link),attempt('d',RECALL_VARIANTS[0],'touch',link),attempt('e',RECALL_VARIANTS[2],'keyboard',link)];
 assert.ok(rows.every(isRecallRecord));
 const d=cognitivePerformance({...state,recallRecords:rows},{processId:'short-term-memory'});
 assert.equal(d.attemptCount,4);assert.equal(d.protocols.length,2);
 const g=d.protocols.find(g=>g.administration.responseMethod==='keyboard');
 assert.equal(g.linkedCount,2);assert.equal(g.attempts[0].preTask.status,'not_linked');assert.deepEqual(g.observedPositionRange,[24,24]);
 const h=g.conditionGroups.find(f=>f.id==='sleepiness').groups[0];assert.equal(h.responseId,'level_4');assert.equal(h.attemptCount,2);assert.equal(h.distinctSourceCount,1);assert.deepEqual(h.exactRange,[6,6]);assert.equal(d.causalClaim,false);
 assert.equal(cognitivePerformance({...state,recallRecords:rows},{processId:'working-memory'}).attemptCount,1);
});
test('deleted or conflicting source is not replaced with another report or used for condition groups',()=>{
 const r=attempt('a',RECALL_VARIANTS[0],'keyboard',link);
 const d=cognitivePerformance({moments:[moment],physiologyRecords:[{...phys,id:'other'}],recallRecords:[r]},{processId:'short-term-memory'});
 assert.equal(d.protocols[0].attempts[0].preTask.status,'linked_source_unavailable');assert.equal(d.protocols[0].linkedCount,0);assert.ok(d.protocols[0].conditionGroups.every(f=>!f.groups.length));
 assert.equal(cognitivePerformance({...state,recallRecords:[r,r]},{processId:'short-term-memory'}).attemptCount,0);
 assert.equal(isRecallRecord({...r,preTaskLink:{...link,extra:'bad'}}),false);
});
test('headless recall preserves explicit references at start and retains historical storage and profile scope',()=>{
 const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)};let n=0;
 const w=createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at});
 const {id}=w.execute('physiology.record',{contextId:'self',reports:{hunger:'level_3'},timing:{},glucose:null,consent:true});
 const input={variantId:RECALL_VARIANTS[0].id,administration:{renderer:'test',responseMethod:'keyboard'},confirmed:true,preTaskLink:{version:LINK_VERSION,momentId:null,physiologyId:id}};
 assert.throws(()=>w.execute('recall.start',{...input,preTaskLink:{...input.preTaskLink,physiologyId:'missing'}}));
 let s=w.execute('recall.start',input);
 for(const length of RECALL_LENGTHS){const response=[];for(let i=0;i<length;i++){response.push(s.digit);s=w.execute('recall.advance',{sessionId:s.id,token:s.token})}s=w.execute('recall.submit',{sessionId:s.id,token:s.token,response});if(s.phase==='feedback')s=w.execute('recall.next',{sessionId:s.id,token:s.token})}
 w.execute('recall.finish',{sessionId:s.id,effort:'low',consent:true});
 assert.deepEqual(w.execute('export.raw',{confirmed:true}).recallRecords[0].preTaskLink,input.preTaskLink);
 const q=()=>w.execute('cognition.performance',{processId:'short-term-memory'});
 assert.equal(q().protocols[0].linkedCount,1);const first=w.snapshot().activeProfile.id;
 w.execute('profiles.create',{name:'B'});assert.equal(q().attemptCount,0);assert.throws(()=>w.execute('recall.start',input));w.execute('profiles.switch',{id:first});w.execute('physiology.delete',{id,confirmed:true});assert.equal(q().protocols[0].attempts[0].preTask.status,'linked_source_unavailable');
});
