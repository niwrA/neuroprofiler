import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const now='2026-12-06T09:00:00.000Z';
function fixture(){
 const bytes=new Map();let fail=false,i=0;
 const storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)};
 const create=()=>createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'First',newProfileId:()=> 'profile-'+(++i),clock:()=>now});
 return {workspace:create(),create,bytes,fail:()=>{fail=true},recover:()=>{fail=false}};
}
const record=w=>w.execute('observation.record-moment',{contextId:'work',activity:'thinking',answers:{energy:'level_3'},note:'private',consent:true});
test('a headless client can record, query, switch and reload without Vue',()=>{
 const f=fixture(),w=f.workspace,id=w.snapshot().activeProfile.id;
 assert.equal(w.revision(),0);record(w);assert.equal(w.revision(),1);
 assert.equal(w.execute('workspace.summary').momentCount,1);
 assert.equal(w.snapshot().scopeRevision,0);
 w.execute('profiles.create',{name:'Second'});
 assert.equal(w.snapshot().scopeRevision,1);assert.equal(w.execute('workspace.summary').momentCount,0);
 w.execute('profiles.switch',{id});assert.equal(w.snapshot().scopeRevision,2);
 assert.equal(w.execute('workspace.summary').momentCount,1);
 assert.equal(f.create().execute('workspace.summary').momentCount,1);
});
test('snapshots are detached and contain no raw observation data or notes',()=>{
 const {workspace:w}=fixture();record(w);const snap=w.snapshot();snap.scores.focus=99;snap.activeProfile.name='Changed';
 assert.notEqual(w.snapshot().scores.focus,99);assert.equal(w.snapshot().activeProfile.name,'First');
 assert.ok(!JSON.stringify(snap).includes('private'));assert.ok(!('observations' in snap));assert.ok(!('dynamicMoments' in snap));
});
test('storage failure leaves revision, snapshot, scope and records unchanged',()=>{
 const f=fixture(),w=f.workspace,before=w.snapshot();f.fail();
 assert.throws(()=>record(w),/quota/);assert.deepEqual(w.snapshot(),before);
 assert.throws(()=>w.execute('profiles.create',{name:'Second'}),/quota/);assert.deepEqual(w.snapshot(),before);
 f.recover();record(w);assert.equal(w.execute('workspace.summary').momentCount,1);
});
test('headless assessment completion persists exactly once and failed save is retryable',()=>{
 const f=fixture(),w=f.workspace;let session=w.execute('assessment.start',{contextId:'self'});
 while(session.status!=='ready')session=w.execute('assessment.answer',{sessionId:session.id,itemId:session.item.id,value:session.item.options[0].value});
 assert.equal(w.revision(),0);f.fail();assert.throws(()=>w.execute('assessment.finish',{sessionId:session.id,consent:true}),/quota/);
 assert.equal(w.execute('assessment.current').session.status,'ready');
 f.recover();w.execute('assessment.finish',{sessionId:session.id,consent:true});assert.equal(w.revision(),1);
 assert.equal(w.snapshot().activeProfile.completed,true);
 assert.equal(w.execute('export.raw',{confirmed:true}).observations.length,22);
});
test('separate workspace instance cannot overwrite a more recent persisted collection',()=>{
 const f=fixture(),w=f.workspace,other=f.create();record(w);
 assert.throws(()=>record(other),/another tab/);assert.equal(other.revision(),0);
 assert.equal(f.create().execute('workspace.summary').momentCount,1);
});
test('historic malformed and conflicting records stay auditable when a new moment is appended',()=>{
 const f=fixture(),key='neuroprofile-profiles-v01';
 record(f.workspace);
 const raw=JSON.parse(f.bytes.get(key)),valid=raw.profiles[0].dynamicMoments[0];
 const conflicting={...valid,responses:valid.responses.map(r=>r.fieldId==='energy'?{...r,responseId:'level_4'}:r)};
 const old=[valid,conflicting,{id:'unknown-old-record'}];
 raw.profiles[0].dynamicMoments=old;f.bytes.set(key,JSON.stringify(raw));
 const w=f.create();assert.equal(w.execute('workspace.summary').momentCount,1);
 const analysis=w.execute('model.evaluate',{relationId:'effort-energy',contextId:'all'});
 assert.equal(analysis.quality.invalidRecords,1);
 assert.equal(analysis.quality.conflictingIds,1);
 const {id}=record(w);
 assert.equal(w.revision(),1);
 assert.deepEqual(w.execute('export.raw',{confirmed:true}).dynamicMoments.slice(0,3),old);
 assert.throws(()=>w.execute('observation.delete-moment',{id,confirmed:true}),/excluded or duplicate/);
 assert.equal(w.revision(),1);
});
test('completed assessment saves the exact framing and one stable administration ID',()=>{
 const f=fixture(),w=f.workspace;
 const defaults=w.snapshot().contextIntake;
 const scope={contextId:'work'};
 const setSetting=workSetting=>w.execute('profile.save-context-setup',{intake:{...defaults,workSetting},consent:true});
 const administer=()=>{
  let session=w.execute('assessment.start',scope);
  const original=session.instrument;
  while(session.status!=='ready')session=w.execute('assessment.answer',{sessionId:session.id,itemId:session.item.id,value:session.item.options[0].value});
  const result=w.execute('assessment.finish',{sessionId:session.id,consent:true});
  assert.equal(result.administrationId,session.id);
  return {id:session.id,description:original.settingDescription};
 };
 setSetting('remote');const remote=administer();
 setSetting('shared');const shared=administer();
 setSetting('mobile');
 assert.notEqual(remote.description,shared.description);
 const reloaded=f.create(),raw=reloaded.execute('export.raw',{confirmed:true});
 assert.deepEqual(raw.assessmentAdministrations.map(x=>[x.id,x.settingDescription]),[[remote.id,remote.description],[shared.id,shared.description]]);
 assert.ok(raw.assessmentAdministrations.every(x=>x.instrumentId==='legacy.context'&&x.variantId&&x.instrumentVersion));
 for(const {id} of [remote,shared]){
  assert.equal(raw.observations.filter(x=>x.administrationId===id).length,12);
  assert.equal(raw.contextSessions.filter(x=>x.administrationId===id).length,1);
 }
 assert.equal(reloaded.snapshot().contextIntake.workSetting,'mobile');
 assert.ok(!JSON.stringify(reloaded.snapshot()).includes(remote.description));
 assert.ok(!JSON.stringify(reloaded.execute('export.summary')).includes(remote.description));
});
test('profile-specific settings are independent of questionnaire data',()=>{
 const {workspace:w}=fixture(),first=w.snapshot().activeProfile.id,prefs={...w.snapshot().interactionPreferences,textSize:'larger'};
 w.execute('profile.save-interaction',{preferences:prefs,consent:true});w.execute('profiles.create',{name:'Other'});
 assert.equal(w.snapshot().interactionPreferences.textSize,'standard');w.execute('profiles.switch',{id:first});
 assert.equal(w.snapshot().interactionPreferences.textSize,'larger');
});

test('discoverable instrument and context preview queries are independent of presentation and do not save',()=>{
 const {workspace:w}=fixture();const definition=w.execute('profile.context-setup'),moment=w.execute('observation.instrument');
 assert.ok(moment.fields.some(f=>f.id==='energy'));assert.ok(moment.activities.includes('thinking'));
 const preview=w.execute('profile.preview-contexts',{intake:{...definition.intake,workType:'none'}});
 assert.ok(!preview.contexts.some(c=>c.id==='work'));assert.equal(w.revision(),0);
 assert.ok(w.execute('observation.instrument').contexts.some(c=>c.id==='work'));
 assert.throws(()=>w.execute('profile.preview-contexts',{intake:{...definition.intake,workType:'invalid'}}));
});

const personalExportRequests=[
 ['export.summary',{}],
 ['export.raw',{confirmed:true}],
 ['export.portable-preview',{mode:'combined'}],
 ['export.portable',{mode:'combined',confirmed:true}]
];
test('personal exports refuse stale profile bytes after another workspace switches, resets or removes the key, without rebinding the write fence',()=>{
 const key='neuroprofile-profiles-v01';
 for(const change of ['switch','reset','remove']){
  const f=fixture(),stale=f.workspace;record(stale);
  const old=stale.snapshot(),before=f.bytes.get(key);
  for(const [id,input] of personalExportRequests)assert.ok(stale.execute(id,input));
  assert.equal(f.bytes.get(key),before,'exporting did not persist anything');
  const current=f.create();
  if(change==='switch')current.execute('profiles.create',{name:'Current profile'});
  else if(change==='reset')current.execute('profiles.reset',{name:'Reset profile',confirmed:true});
  else f.bytes.delete(key);
  const latest=f.bytes.get(key);
  for(const [id,input] of personalExportRequests)assert.throws(()=>stale.execute(id,input),/changed in another tab.*Reload.*no file/);
  assert.throws(()=>record(stale),/another tab/);
  assert.equal(f.bytes.get(key),latest,'a failed export never adopts/rebinds storage or resurrects records');
  assert.deepEqual(stale.snapshot(),old);
  if(change!=='remove'){
   assert.equal(current.execute('export.raw',{confirmed:true}).profileId,current.snapshot().activeProfile.id);
   assert.equal(current.execute('export.raw',{confirmed:true}).dynamicMoments.length,0);
  }
 }
});
test('captured freshness is nonmutating and cannot be rebound by another read; unavailable storage fails closed',()=>{
 const f=fixture(),key='neuroprofile-profiles-v01';
 const old=f.bytes.get(key);
 let unavailable=false;
 const storage={getItem:k=>{if(unavailable)throw Error('denied');return f.bytes.get(k)??null},setItem:(k,v)=>f.bytes.set(k,v),removeItem:k=>f.bytes.delete(k)};
 const repository=createLocalProfileRepository(storage);
 repository.read();const captured=repository.captureFreshness();captured();
 f.bytes.set(key,old+' ');
 repository.read();assert.throws(()=>captured(),/another tab/);
 const latest=repository.captureFreshness();latest();
 unavailable=true;assert.throws(()=>latest(),/could not be checked.*no file/);
});
