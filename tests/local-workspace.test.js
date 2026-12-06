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
test('filtered historic records are retained and rejected for destructive writes',()=>{
 const f=fixture(),key='neuroprofile-profiles-v01',raw=JSON.parse(f.bytes.get(key));raw.profiles[0].dynamicMoments=[{id:'unknown-old-record'}];f.bytes.set(key,JSON.stringify(raw));
 const w=f.create();assert.equal(w.execute('workspace.summary').momentCount,0);
 assert.throws(()=>record(w),/excluded or duplicate/);assert.equal(w.revision(),0);
 assert.deepEqual(w.execute('export.raw',{confirmed:true}).dynamicMoments,[{id:'unknown-old-record'}]);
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
