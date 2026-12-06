import test from 'node:test';
import assert from 'node:assert/strict';
import {generateRecallSequences,scoreRecallTrial,summarizeRecall,isRecallRecord,RECALL_LENGTHS,RECALL_VARIANTS} from '../src/domain/sequence-recall.js';
import {createRecallController,RECALL_OPERATIONS} from '../src/application/recall-session.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
import {localEnglishVoices,speakDigit} from '../src/adapters/spoken-digits.js';
const now='2026-12-06T09:00:00.000Z';
const visual=RECALL_VARIANTS[0].id,spoken=RECALL_VARIANTS[1].id;
const admin={renderer:'test-client',responseMethod:'keyboard'};
function fixture(){
 const state={profileId:'a',recallRecords:[]};let writes=0,fail=false;
 const controller=createRecallController({random:()=>0.23,newId:()=> 'recall-test'});
 const run=(capabilityId,input={})=>controller.execute({state,capabilityId,input,clock:()=>now,commit:(id,patch)=>{assert.equal(id,state.profileId);if(fail)throw Error('quota');Object.assign(state,patch);writes++}});
 return {run,state,writes:()=>writes,fail:()=>{fail=true},recover:()=>{fail=false}};
}
const start=(run,variantId=visual,administration=admin)=>run('recall.start',{variantId,administration,confirmed:true});
function action(run,s,id,extra={}){return run(id,{sessionId:s.id,token:s.token,...extra})}
function complete(run,s,incorrect=false){
 while(s.phase!=='complete'){
  const sequence=[];
  while(s.phase==='present'){sequence.push(s.digit);s=action(run,s,'recall.advance')}
  assert.equal(s.phase,'respond');assert.ok(!('digit' in s));
  s=action(run,s,'recall.submit',{response:incorrect&&!s.practice?sequence.map(d=>d==='1'?'2':'1'):sequence});
  if(s.phase==='feedback')s=action(run,s,'recall.next');
 }
 return s;
}
test('protocol lengths and deterministic sequences are valid',()=>{const seq=generateRecallSequences(()=>0.23);assert.deepEqual(seq.map(s=>s.length),RECALL_LENGTHS);assert.ok(seq.flat().every(d=>d==='3'));assert.throws(()=>generateRecallSequences(()=>1));});
test('exact and positional matches remain descriptive and practice is excluded',()=>{assert.deepEqual(scoreRecallTrial(['1','2','3'],['1','3','3']),{length:3,positionMatches:2,exact:false});assert.throws(()=>scoreRecallTrial(['1'],['0']));assert.throws(()=>scoreRecallTrial(['1','2'],['1']));const summary=summarizeRecall([{practice:true,length:2,positionMatches:2,exact:true},{practice:false,length:3,positionMatches:2,exact:false}]);assert.equal(summary.completedTrials,1);assert.equal(summary.positions,3);assert.equal(summary.diagnostic,false);});
test('headless visual session discloses one digit, rejects stale actions and saves only on consent',()=>{const f=fixture();let s=start(f.run);assert.equal(s.digit,'3');assert.ok(!('sequences' in s));const next=action(f.run,s,'recall.advance');assert.throws(()=>action(f.run,s,'recall.advance'),/Stale/);assert.throws(()=>action(f.run,next,'recall.submit',{response:['3','3']}));s=complete(f.run,startAfterCancel(f,next));assert.equal(s.summary.exactTrials,6);assert.equal(s.summary.positions,24);assert.equal(f.writes(),0);assert.throws(()=>f.run('recall.finish',{sessionId:s.id,effort:'low',consent:false}));f.run('recall.finish',{sessionId:s.id,effort:'low',consent:true});assert.equal(f.writes(),1);assert.ok(isRecallRecord(f.state.recallRecords[0]));assert.equal(f.state.recallRecords[0].effort,'low');assert.equal(f.run('recall.current').session,null);});
function startAfterCancel(f,s){f.run('recall.cancel',{sessionId:s.id,confirmed:true});return start(f.run)}
test('sparse responses are rejected before advancing and can be retried',()=>{
 const f=fixture();let s=start(f.run);
 while(s.phase==='present')s=action(f.run,s,'recall.advance');
 const sparse=Array(s.length);sparse[0]='3';
 assert.throws(()=>action(f.run,s,'recall.submit',{response:sparse}),/Invalid sequence or response/);
 assert.equal(f.run('recall.current').session.token,s.token);
 assert.equal(f.run('recall.current').session.phase,'respond');assert.equal(f.writes(),0);
 s=action(f.run,s,'recall.submit',{response:Array(s.length).fill('3')});
 s=complete(f.run,action(f.run,s,'recall.next'));
 f.run('recall.finish',{sessionId:s.id,effort:'low',consent:true});
 assert.equal(f.writes(),1);
 const broken=structuredClone(f.state.recallRecords[0]);delete broken.trials[0];
 assert.equal(isRecallRecord(broken),false);
 assert.throws(()=>scoreRecallTrial(Array(2),['3','3']));
 assert.throws(()=>scoreRecallTrial(['3','3'],Array(2),'reverse'));
});
test('spoken administration has distinct provenance and separate history',()=>{const f=fixture();assert.throws(()=>start(f.run,spoken,admin));const s=complete(f.run,start(f.run,spoken,{...admin,voice:'local-en',language:'en-GB'}),true);assert.equal(s.summary.exactTrials,0);f.run('recall.finish',{sessionId:s.id,effort:'high',consent:true});const r=f.run('recall.history').records[0];assert.equal(r.variantId,spoken);assert.equal(r.administration.voice,'local-en');assert.equal(r.summary.positionMatches,0);assert.ok(!('trials' in r));});
test('failed save is retryable without data mutation',()=>{const f=fixture(),s=complete(f.run,start(f.run));f.fail();assert.throws(()=>f.run('recall.finish',{sessionId:s.id,effort:'not_reported',consent:true}),/quota/);assert.equal(f.run('recall.current').session.phase,'complete');assert.equal(f.state.recallRecords.length,0);f.recover();f.run('recall.finish',{sessionId:s.id,effort:'not_reported',consent:true});assert.equal(f.writes(),1);});
test('scope changes discard unsaved attempt, and cancellation never writes',()=>{const f=fixture(),s=start(f.run);f.state.profileId='b';assert.equal(f.run('recall.current').session,null);assert.throws(()=>action(f.run,s,'recall.advance'));const next=start(f.run);f.run('recall.cancel',{sessionId:next.id,confirmed:true});assert.equal(f.writes(),0);});
test('persisted record validator recomputes score and rejects altered data',()=>{const f=fixture(),s=complete(f.run,start(f.run));f.run('recall.finish',{sessionId:s.id,effort:'low',consent:true});const r=structuredClone(f.state.recallRecords[0]);r.trials[1].positionMatches=0;assert.equal(isRecallRecord(r),false);});
test('workspace keeps recall records isolated, raw-exportable and outside questionnaire observations',()=>{const bytes=new Map();let n=0;const storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)};const create=()=>createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now});const w=create(),id=w.snapshot().activeProfile.id;const run=w.execute;const oldScores=w.snapshot().scores;const s=complete(run,start(run));run('recall.finish',{sessionId:s.id,effort:'low',consent:true});assert.equal(run('recall.history').records.length,1);assert.deepEqual(w.snapshot().scores,oldScores);assert.equal(run('export.raw',{confirmed:true}).observations.length,0);assert.equal(run('export.raw',{confirmed:true}).recallRecords.length,1);assert.ok(!('recallRecords' in run('export.summary')));run('profiles.create',{name:'B'});assert.equal(run('recall.history').records.length,0);run('profiles.switch',{id});assert.equal(create().execute('recall.history').records.length,1);run('recall.delete',{id:s.id,confirmed:true});assert.equal(run('recall.history').records.length,0);});
test('local speech adapter filters remote voices and handles success, failure and cancellation',async()=>{const voice={localService:true,lang:'en-GB',voiceURI:'local'};assert.deepEqual(localEnglishVoices({getVoices:()=>[voice,{localService:false,lang:'en-US'},{localService:true,lang:'nl-NL'}]}),[voice]);class U{constructor(text){this.text=text}}let said;await speakDigit({speech:{speak:u=>{said=u.text;u.onstart();u.onend()}},Utterance:U,voice,digit:'3'});assert.equal(said,'3');await assert.rejects(speakDigit({speech:{speak:u=>u.onend()},Utterance:U,voice,digit:'3'}),/did not start/);await assert.rejects(speakDigit({speech:{speak:u=>u.onerror()},Utterance:U,voice,digit:'4'}),/failed/);const aborter=new AbortController();let cancelled=false;const pending=speakDigit({speech:{speak:()=>{},cancel:()=>{cancelled=true}},Utterance:U,voice,digit:'2',signal:aborter.signal});aborter.abort();await assert.rejects(pending,/cancelled/);assert.equal(cancelled,true);});
test('catalog operations are distinct and require confirmations for persistence',()=>{const f=fixture(),c=f.run('recall.catalog');assert.equal(c.protocol.comparability,'not_established');assert.equal(c.variants.length,4);assert.equal(new Set(RECALL_OPERATIONS.map(x=>x.id)).size,RECALL_OPERATIONS.length);assert.equal(RECALL_OPERATIONS.find(x=>x.id==='recall.finish').interaction.requiresConfirmation,true);});

test('reverse recall scores against reversed order without mutating stimulus',()=>{const seq=['2','7','4'];assert.deepEqual(scoreRecallTrial(seq,['4','7','2'],'reverse'),{length:3,positionMatches:3,exact:true});assert.equal(scoreRecallTrial(seq,seq,'reverse').exact,false);assert.deepEqual(seq,['2','7','4']);assert.throws(()=>scoreRecallTrial(seq,seq,'unknown'));});
test('both reverse variants retain distinct instrument provenance and validate saved trials',()=>{for(const variant of RECALL_VARIANTS.filter(v=>v.responseOrder==='reverse')){const state={profileId:'a',recallRecords:[]};let n=0;const controller=createRecallController({random:()=>((n++%9)+.2)/9,newId:()=> 'reverse-test'});const run=(capabilityId,input={})=>controller.execute({state,capabilityId,input,clock:()=>now,commit:(id,patch)=>Object.assign(state,patch)});let s=start(run,variant.id,variant.modality==='auditory'?{...admin,voice:'local-en',language:'en-GB'}:admin);while(s.phase!=='complete'){const digits=[];while(s.phase==='present'){digits.push(s.digit);s=action(run,s,'recall.advance')}s=action(run,s,'recall.submit',{response:digits.reverse()});if(s.phase==='feedback')s=action(run,s,'recall.next')}assert.equal(s.summary.exactTrials,6);run('recall.finish',{sessionId:s.id,effort:'low',consent:true});const record=state.recallRecords[0];assert.equal(record.instrumentId,'backward-serial-digit-recall');assert.ok(isRecallRecord(record));assert.equal(isRecallRecord({...record,instrumentId:'forward-serial-digit-recall'}),false);assert.equal(run('recall.history').records[0].responseOrder,'reverse')}});

test('recall append preserves excluded raw records and destructive edits are refused',()=>{
 const bytes=new Map();let n=0;
 const storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)};
 const repository=createLocalProfileRepository(storage);
 const create=()=>createLocalWorkspace({repository,initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now});
 create();
 const opaque={id:'future-pilot',version:'future',notes:{retained:['as authored']}};
 const existing=repository.read();
 existing.profiles[0].recallRecords=[opaque,null];
 repository.write(existing);
 const run=create().execute,s=complete(run,start(run));
 run('recall.finish',{sessionId:s.id,effort:'low',consent:true});
 assert.equal(run('recall.history').records.length,1);
 const backup=run('export.raw',{confirmed:true}).recallRecords;
 assert.deepEqual(backup.slice(0,2),[opaque,null]);
 assert.equal(backup[2].id,s.id);
 assert.throws(()=>run('recall.delete',{id:s.id,confirmed:true}),/excluded or duplicate/);
 assert.deepEqual(run('export.raw',{confirmed:true}).recallRecords,backup);
});
