import test from 'node:test';
import assert from 'node:assert/strict';
import {CONTRASTS,EXPLORATION_VERSION,createExploration,isExplorationRecord,explorationCatalog} from '../src/domain/personal-context-exploration.js';
import {executeExploration} from '../src/application/exploration-operations.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const now='2026-12-06T09:00:00.000Z';
const input={contextId:'self',topicId:'starting',appraisal:'mixed',goal:'understand',contrast:{id:'starting-interest.v1',a:'often',b:'sometimes'},consent:true};
function fixture(){const bytes=new Map();let n=0,fail=false;const storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)};const create=()=>createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now});return {w:create(),create,fail:()=>fail=true,recover:()=>fail=false}}
test('all topic evaluations are separate from contrast definitions and goal is not inferred',()=>{const c=explorationCatalog();assert.equal(c.topics.length,22);assert.equal(CONTRASTS.length,8);assert.ok(CONTRASTS.every(x=>x.conditions.length===2&&x.outcome));const a=createExploration({...input,appraisal:'unwanted',goal:'none',contrast:null,id:'x',recordedAt:now});assert.equal(a.goal,'none');assert.equal(a.appraisal,'unwanted');assert.equal(a.version,EXPLORATION_VERSION);assert.ok(isExplorationRecord(a));});
test('reject mismatched topic, invalid appraisal, incomplete contrast and no consent',()=>{const base={...input,id:'x',recordedAt:now};for(const patch of [{topicId:'memory'},{appraisal:'bad'},{goal:'bad'},{contrast:{id:'starting-interest.v1',a:'often'}},{contrast:{id:'starting-interest.v1',a:'often',b:'bad'}},{consent:false}])assert.throws(()=>createExploration({...base,...patch}));});
test('retrospective comparisons preserve missing and variable responses without a score or causal claim',()=>{const {w}=fixture();w.execute('exploration.record',{...input,contrast:{id:'starting-interest.v1',a:'varies',b:'not_applicable'}});const e=w.execute('exploration.evidence',{contextId:'self',relationId:'motivation-effort'});assert.equal(e.causalClaim,false);const row=e.records[0];assert.equal(row.comparison.status,'retrospective_unmatched_reports');assert.deepEqual(row.comparison.conditions.map(c=>c.responseKind),['variable','missing']);assert.equal(row.comparison.causalClaim,false);assert.equal(w.execute('exploration.evidence',{contextId:'self',relationId:'sensory-fatigue'}).records.length,0);assert.equal(w.execute('exploration.evidence',{contextId:'work',relationId:'all'}).records.length,0);});
test('records preserve legacy scores and inquiry records and are omitted from ordinary summary',()=>{const {w,create}=fixture();const scores=w.snapshot().scores;w.execute('exploration.record',input);assert.deepEqual(w.snapshot().scores,scores);assert.equal(w.execute('inquiry.history').records.length,0);assert.equal(create().execute('exploration.history').records.length,1);const raw=w.execute('export.raw',{confirmed:true});assert.equal(raw.explorationRecords.length,1);assert.equal(raw.inquiryRecords.length,0);assert.ok(!('explorationRecords' in w.execute('export.summary')));});
test('writes need consent, preserve state on storage failure, and are profile scoped',()=>{const f=fixture(),w=f.w;assert.throws(()=>w.execute('exploration.record',{...input,consent:false}));f.fail();assert.throws(()=>w.execute('exploration.record',input),/quota/);assert.equal(w.execute('exploration.history').records.length,0);f.recover();const {id}=w.execute('exploration.record',input);const first=w.snapshot().activeProfile.id;w.execute('profiles.create',{name:'B'});assert.equal(w.execute('exploration.history').records.length,0);assert.throws(()=>w.execute('exploration.delete',{id,confirmed:true}));w.execute('profiles.switch',{id:first});assert.equal(w.execute('exploration.history').records.length,1);w.execute('exploration.delete',{id,confirmed:true});assert.equal(w.execute('exploration.history').records.length,0);});

test('controller appends to raw explorations without discarding excluded or duplicate rows',()=>{
 const known=createExploration({...input,id:'known',recordedAt:now}),future={...known,id:'future',version:'future.version',extra:'retain'},raw=[future,known,null,{...known,extra:'retain duplicate'}];
 let patch;
 const state={profileId:'p1',rawProfile:{explorationRecords:raw},explorationRecords:[known],availableContexts:[{id:'self'}]};
 const run=(capabilityId,payload,id='new')=>executeExploration({state,capabilityId,input:payload,newId:()=>id,clock:()=>now,commit:(profileId,next)=>{assert.equal(profileId,'p1');patch=next}});
 assert.deepEqual(run('exploration.history',{}).records.map(r=>r.id),['known']);
 assert.throws(()=>run('exploration.record',input,'future'),/Duplicate exploration ID/);
 assert.throws(()=>run('exploration.delete',{id:'known',confirmed:true}),/ambiguous/);
 assert.equal(patch,undefined);
 assert.deepEqual(run('exploration.record',input),{id:'new'});
 assert.deepEqual(patch.explorationRecords,[...raw,createExploration({...input,id:'new',recordedAt:now})]);
 state.rawProfile.explorationRecords={unexpected:'retain'};
 assert.throws(()=>run('exploration.record',input),/no records were overwritten/);
});
