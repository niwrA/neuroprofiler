import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {countPriorExposure,buildOutcomeSeries} from '../src/domain/longitudinal-series.js';
import {makeAnchorStart} from '../src/domain/anchor-start-exposure.js';
import {createProgramme,attachAnchor,attachmentCandidates,anchorReferences,transitionProgramme} from '../src/domain/longitudinal-programme.js';
import {RECALL_LENGTHS,RECALL_VARIANTS,RECALL_VERSION,scoreRecallTrial} from '../src/domain/sequence-recall.js';
import {createResponsePlan,RESPONSE_VERSION} from '../src/domain/response-speed.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
const variantId='digit-recall.visual.self-paced.v1',responseId='simple-visual.v1',at='2027-01-04T08:00:00.000Z',created='2027-01-03T10:00:00.000Z';
const t=(h,m=0)=>'2027-01-04T'+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0')+':00.000Z';
const admin={renderer:'synthetic',responseMethod:'keyboard'};
function recall(id,startedAt=t(7),recordedAt=t(7,5),administration=admin){
 const v=RECALL_VARIANTS[0];
 return {id,instrumentId:v.instrumentId,variantId:v.id,version:RECALL_VERSION,startedAt,recordedAt,consent:true,effort:'low',administration,trials:RECALL_LENGTHS.map((length,i)=>{const sequence=Array.from({length},(_,n)=>String(n+1));return {practice:i===0,sequence,response:[...sequence],...scoreRecallTrial(sequence,sequence)}})};
}
function response(id){
 return {id,variantId:responseId,version:RESPONSE_VERSION,startedAt:t(7,10),recordedAt:t(7,12),consent:true,administration:{renderer:'vue-response-v1',inputMethod:'keyboard',deviceContext:'not_reported',timingMethod:'browser-frame-callback-to-input-handler.v1'},trials:createResponsePlan(responseId,()=>0.5).map(x=>({...x,phase:'stimulus',response:null,latencyMs:null,outcome:'omission'}))};
}
const marker=(id,startedAt=t(6),administration=admin)=>makeAnchorStart({id,kind:'recall',variantId,version:RECALL_VERSION,startedAt,administration});
const request={startDate:'2027-01-04',weeks:4,zone:'Europe/Amsterdam',weekdays:[1],localTimes:['08:00'],windowMinutes:30,protocolIds:[variantId,responseId]};
const programme=()=>createProgramme({id:'programme-1',createdAt:created,request});
const all=(state,programmes=[],now=at)=>buildOutcomeSeries(state,{programmeId:null,programmes,now});
test('independent prior-exposure examples replay against pure implementation',()=>{
 for(const s of model.capabilities.find(c=>c.id==='longitudinal.prior-exposure').scenarios){
  const {point,saved,unmatched}=s.input.timings;assert.deepEqual({prior:countPriorExposure(point,saved,unmatched)},s.expected,s.name);
 }
});
test('exact strata, distinct raw outcomes, future/duplicate exclusion and deduplicated known exposure',()=>{
 const first=recall('first',t(5),t(5,5)),later=recall('later'),other=recall('other',t(6),t(6,5),{...admin,responseMethod:'touch'}),dup=recall('dup',t(5,10),t(5,15));
 const state={rawProfile:{recallRecords:[first,later,other,dup,dup,recall('future',t(9),t(9,5))],responseRecords:[response('response')],anchorExposureStarts:[marker('first',first.startedAt),marker('unmatched'),marker('other',other.startedAt),marker('dup',dup.startedAt),marker('future-start',t(9))]}};
 const result=all(state);assert.equal(result.groups.length,3);assert.equal(result.excluded.futureSaved,1);assert.equal(result.excluded.futureStarts,1);assert.equal(result.excluded.conflictingStarts,2);
 const points=result.groups.flatMap(g=>g.points);assert.equal(points.length,4);const p=points.find(p=>p.recordId==='later');
 assert.deepEqual(p.priorExposure.sameProtocol,{completedAttempts:2,completedPracticeTrials:2,unmatchedStarts:1,overlappingOrTiedSavedAttempts:0});
 assert.deepEqual(p.priorExposure.sameAdministration,{completedAttempts:1,completedPracticeTrials:1,unmatchedStarts:1,overlappingOrTiedSavedAttempts:0});
 assert.equal(p.outcome.exactTrials,6);assert.equal(p.temporalContext.status,'not_reported');assert.equal(p.preTask.status,'not_linked');
 const q=points.find(p=>p.recordId==='response');assert.equal(q.outcome.correct,0);assert.equal(q.outcome.omission,12);assert.equal(q.outcome.medianCorrectMs,null);
 assert.equal(result.practiceSeparated,false);assert.equal(result.completeExposureHistory,false);
});
test('selected programme includes only exact explicit links and represents missing/deleted slots without zero scores',()=>{
 const earlier=recall('earlier',t(5),t(5,5)),linked=recall('linked'),unlinked=response('unlinked');
 const state={rawProfile:{recallRecords:[earlier,linked],responseRecords:[unlinked]}};
 const p=programme(),occurrenceId=p.occurrences[0].id,refs=anchorReferences(state);
 const q=attachAnchor(p,{occurrenceId,kind:'recall',recordId:'linked',now:at,confirmed:true},refs);
 const series=buildOutcomeSeries(state,{programmeId:q.id,programmes:[q],now:at});
 assert.equal(series.groups.length,1);assert.equal(series.groups[0].points.length,1);assert.equal(series.groups[0].points[0].priorExposure.sameProtocol.completedAttempts,1);
 assert.equal(series.slots.length,8);assert.equal(series.slots[0].status,'available');assert.equal(series.slots[1].status,'not_linked');
 const deleted=buildOutcomeSeries({rawProfile:{recallRecords:[earlier]}},{programmeId:q.id,programmes:[q],now:at});
 assert.equal(deleted.groups.length,0);assert.equal(deleted.slots[0].status,'source_unavailable');assert.equal(deleted.slots[0].occurrenceStatus,'partial');
 assert.throws(()=>buildOutcomeSeries(state,{programmeId:'bad',programmes:[q],now:at}));
});
test('candidate list and attach command agree, including idempotency, future record and pause interval',()=>{
 const p=programme(),occurrenceId=p.occurrences[0].id,refs=anchorReferences({recallRecords:[recall('ok'),recall('future',t(8,1),t(8,5)),recall('outside',t(6),t(6,5)),recall('span',t(6,50),t(7,10))]});
 const paused=transitionProgramme(p,{type:'pause',now:t(6,55),confirmed:true});
 const resumed=transitionProgramme(paused,{type:'resume',now:t(6,59),confirmed:true});
 const candidates=attachmentCandidates(resumed,occurrenceId,refs,at);
 assert.deepEqual(candidates.map(r=>r.recordId),['ok']);
 for(const r of refs){
  const input={occurrenceId,kind:r.kind,recordId:r.recordId,now:at,confirmed:true};
  if(candidates.includes(r))assert.notEqual(attachAnchor(resumed,input,refs),resumed);
  else assert.throws(()=>attachAnchor(resumed,input,refs));
 }
 const q=attachAnchor(resumed,{occurrenceId,kind:'recall',recordId:'ok',now:at,confirmed:true},refs);
 assert.deepEqual(attachmentCandidates(q,occurrenceId,refs,at),[]);
 assert.deepEqual(attachmentCandidates(paused,occurrenceId,refs,at),[]);
});
test('scoped workspace query is read-only and isolates profiles; candidates use actual persisted collection',()=>{
 const bytes=new Map();let n=0,now=created;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)});
 const options={repository,initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now};
 const w=createLocalWorkspace(options),p=w.execute('longitudinal.create',{request,confirmed:true});
 const c=repository.read();c.profiles[0].recallRecords=[recall('one')];repository.write(c);now=at;
 const r=createLocalWorkspace(options),rev=r.revision(),occurrenceId=p.occurrences[0].id;
 assert.equal(r.execute('longitudinal.outcome-series',{programmeId:null}).groups[0].points.length,1);
 assert.equal(r.execute('longitudinal.attachment-candidates',{id:p.id,occurrenceId}).records[0].recordId,'one');
 assert.equal(r.revision(),rev);
 r.execute('longitudinal.attach',{id:p.id,occurrenceId,kind:'recall',recordId:'one',confirmed:true});
 assert.equal(r.execute('longitudinal.outcome-series',{programmeId:p.id}).groups[0].points.length,1);
 assert.deepEqual(r.execute('longitudinal.attachment-candidates',{id:p.id,occurrenceId}).records,[]);
 r.execute('profiles.create',{name:'B'});assert.deepEqual(r.execute('longitudinal.outcome-series',{programmeId:null}).groups,[]);
 assert.throws(()=>r.execute('longitudinal.outcome-series',{programmeId:p.id}));
});
