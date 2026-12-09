import test from 'node:test';
import assert from 'node:assert/strict';
import {RESPONSE_PROTOCOLS,createResponsePlan,classifyResponse,summarizeResponse,isResponseRecord,loadResponseRecords} from '../src/domain/response-speed.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-07T10:00:00.000Z';
const admin={renderer:'vue-response-v1',inputMethod:'keyboard',deviceContext:'not_reported',timingMethod:'browser-frame-callback-to-input-handler.v1'};
test('response protocols are balanced, random foreperiods bounded and outcomes separate',()=>{
 const p=createResponsePlan('choice-visual.v1',()=>.5);assert.equal(p.length,14);assert.equal(p.filter(t=>t.practice).length,2);assert.equal(p.slice(2).filter(t=>t.target==='left').length,6);assert.ok(p.every(t=>t.delayMs>=800&&t.delayMs<=1800));
 assert.equal(classifyResponse({target:'left',response:'right',latencyMs:250,phase:'stimulus'}),'incorrect');
 assert.equal(classifyResponse({target:'left',response:'left',latencyMs:90,phase:'stimulus'}),'anticipatory');
 assert.equal(classifyResponse({target:'left',response:'left',latencyMs:null,phase:'waiting'}),'early');
 assert.equal(classifyResponse({target:'left',response:null,latencyMs:null,phase:'stimulus'}),'omission');
 assert.throws(()=>classifyResponse({target:'left',response:'left',latencyMs:3001,phase:'stimulus'}));
});
test('latency summaries exclude practice and noncorrect responses without removing errors from denominator',()=>{
 const s=summarizeResponse([{practice:true,outcome:'correct',latencyMs:100},{practice:false,outcome:'correct',latencyMs:200},{practice:false,outcome:'correct',latencyMs:400},{practice:false,outcome:'early',latencyMs:null},{practice:false,outcome:'incorrect',latencyMs:180}]);
 assert.equal(s.completedTrials,4);assert.equal(s.correct,2);assert.equal(s.early,1);assert.equal(s.incorrect,1);assert.equal(s.medianCorrectMs,300);assert.equal(s.madCorrectMs,100);assert.equal(summarizeResponse([{practice:false,outcome:'omission'}]).medianCorrectMs,null);
});
function fixture(){let n=0,fail=false;const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)};const w=createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at});return {w,fail:()=>fail=true,recover:()=>fail=false}}
function complete(w,input={}){
 let s=w.execute('response.start',{variantId:'choice-visual.v1',administration:admin,confirmed:true,...input});
 assert.equal(s.target,undefined);assert.throws(()=>w.execute('recall.start',{variantId:'digit-recall.visual.self-paced.v1',administration:{renderer:'test',responseMethod:'keyboard'},confirmed:true}));
 for(let i=0;i<14;i++){const old=s;s=w.execute('response.reveal',{sessionId:s.id,token:s.token});assert.throws(()=>w.execute('response.reveal',{sessionId:s.id,token:old.token}));s=w.execute('response.submit',{sessionId:s.id,token:s.token,response:s.target,latencyMs:250+i});if(s.phase==='feedback')s=w.execute('response.next',{sessionId:s.id,token:s.token})}return s;
}
test('session scope, stale tokens, commit retry, raw export and cognitive projection',()=>{
 const f=fixture(),w=f.w,scores=w.snapshot().scores;const {id}=w.execute('physiology.record',{contextId:'self',reports:{sleepiness:'level_3'},timing:{},glucose:null,consent:true});
 const s=complete(w,{preTaskLink:{version:'pre-task-link.1',momentId:null,physiologyId:id}});assert.equal(s.summary.correct,12);assert.equal(w.execute('response.history').records.length,0);
 f.fail();assert.throws(()=>w.execute('response.finish',{sessionId:s.id,consent:true}),/quota/);f.recover();const result=w.execute('response.finish',{sessionId:s.id,consent:true});assert.equal(result.summary.correct,12);assert.deepEqual(w.snapshot().scores,scores);
 const raw=w.execute('export.raw',{confirmed:true});assert.ok(isResponseRecord(raw.responseRecords[0]));assert.equal(raw.responseRecords[0].preTaskLink.physiologyId,id);assert.ok(!('responseRecords' in w.execute('export.summary')));
 const q=()=>w.execute('cognition.performance',{processId:'processing-speed'});assert.equal(q().attemptCount,1);assert.equal(q().protocols[0].linkedCount,1);
 const first=w.snapshot().activeProfile.id;w.execute('profiles.create',{name:'B'});assert.equal(q().attemptCount,0);w.execute('profiles.switch',{id:first});w.execute('physiology.delete',{id,confirmed:true});assert.equal(q().protocols[0].linkedCount,0);w.execute('response.delete',{id:result.id,confirmed:true});assert.equal(q().attemptCount,0);
});
test('discarded and switched-profile tasks do not persist and invalid administration is rejected',()=>{
 const {w}=fixture(),args={variantId:'simple-visual.v1',administration:admin,confirmed:true};assert.throws(()=>w.execute('response.start',{...args,administration:{...admin,inputMethod:'unknown'}}));let s=w.execute('response.start',args);w.execute('response.cancel',{sessionId:s.id,confirmed:true});assert.equal(w.execute('response.history').records.length,0);s=w.execute('response.start',args);w.execute('profiles.create',{name:'B'});assert.throws(()=>w.execute('response.reveal',{sessionId:s.id,token:s.token}));assert.equal(w.execute('response.history').records.length,0);
});

test('conflicting response IDs never choose an arbitrary saved result',()=>{
 const {w}=fixture(),s=complete(w);w.execute('response.finish',{sessionId:s.id,consent:true});
 const [record]=w.execute('export.raw',{confirmed:true}).responseRecords;
 const other={...record,id:'other'};
 assert.deepEqual(loadResponseRecords({responseRecords:[record,{id:record.id},other]}),[other]);
 assert.deepEqual(loadResponseRecords({responseRecords:[record,record]}),[]);
});
