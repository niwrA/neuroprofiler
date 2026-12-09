import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
import {buildPortablePersonModel} from '../src/domain/portable-person-model.js';
import {RECALL_LENGTHS,RECALL_VARIANTS,RECALL_VERSION,scoreRecallTrial} from '../src/domain/sequence-recall.js';
import {createExploration} from '../src/domain/personal-context-exploration.js';
const at='2026-12-08T12:34:56.789Z';
const id='private-profile-id';
function fixture(){
 const bytes=new Map();let n=0;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)});
 return createLocalWorkspace({repository,initialName:'Private Name',newProfileId:()=>id+(++n),clock:()=>at});
}
function recall(id,renderer='private-renderer-identifier'){
 const v=RECALL_VARIANTS[0];
 return {id,instrumentId:v.instrumentId,variantId:v.id,version:RECALL_VERSION,startedAt:at,recordedAt:at,consent:true,effort:'low',administration:{renderer,responseMethod:'keyboard'},trials:RECALL_LENGTHS.map((length,i)=>{const sequence=Array.from({length},(_,n)=>String(n+1));return {practice:i===0,sequence,response:[...sequence],...scoreRecallTrial(sequence,sequence)}})};
}
test('empty profiles never export fabricated scores, names or private defaults',()=>{
 const w=fixture(),p=w.execute('export.portable-preview',{mode:'combined'});
 assert.equal(p.schemaVersion,'1.0.0');assert.equal(p.privacy.anonymityGuaranteed,false);
 assert.equal(p.cognitiveProcesses.length,11);assert.ok(p.cognitiveProcesses.every(x=>x.groups.length===0));
 assert.deepEqual(p.contextualSelfReports.settings,[]);
 assert.ok(!JSON.stringify(p).includes('Private Name'));
 assert.ok(!JSON.stringify(p).includes(id));
 assert.throws(()=>w.execute('export.portable',{mode:'combined'}));
 assert.throws(()=>w.execute('export.portable',{mode:'combined',confirmed:false}));
 assert.throws(()=>w.execute('export.portable-preview',{mode:'everything'}));
 assert.throws(()=>w.execute('export.portable-preview',{mode:'combined',profileId:'another'}));
 assert.deepEqual(w.execute('export.portable',{mode:'combined',confirmed:true}),p);
});
test('projection whitelists outputs, retains separate groups and removes private IDs and raw material',()=>{
 const r=recall('private-recall-id'),r2=recall('private-recall-2','another-private-renderer');
 const a=createExploration({id:'private-appraisal-id',contextId:'work',topicId:'focus',appraisal:'valuable',goal:'keep',contrast:null,consent:true,recordedAt:at});
 const p=buildPortablePersonModel({profileId:id,assessmentProfile:{id,name:'Private Name'},rawProfile:{recallRecords:[r,r2],explorationRecords:[{...a,note:'private note'}],endocrineRecords:[{secret:'private biology'}],dynamicMoments:[{note:'private moment'}]}},{mode:'combined'});
 const g=p.cognitiveProcesses.find(x=>x.id==='short-term-memory').groups;
 assert.equal(g.length,2);assert.equal(g[0].attemptCountBand,'1');
 assert.deepEqual(g[0].metrics.map(x=>x.observedRange),[[6,6],[24,24]]);
 assert.equal(p.contextualSelfReports.settings[0].topics[0].preferredGoal.id,'keep');
 const json=JSON.stringify(p);
 for(const secret of ['Private Name',id,'private-recall','private-renderer','private-appraisal-id','private note','private biology','private moment',at,'sequence":','trials":'])assert.ok(!json.includes(secret),secret);
});
test('ambiguous and duplicated records are excluded; context sections can be omitted',()=>{
 const a=createExploration({id:'a',contextId:'work',topicId:'focus',appraisal:'valuable',goal:'keep',contrast:null,consent:true,recordedAt:at});
 const r=recall('duplicate');
 const state={profileId:id,assessmentProfile:{id},rawProfile:{recallRecords:[r,r],explorationRecords:[a,{...a,id:'b',goal:'none'}]}};
 const p=buildPortablePersonModel(state,{mode:'combined'});
 assert.ok(p.cognitiveProcesses.every(x=>x.groups.length===0));
 assert.deepEqual(p.contextualSelfReports.settings,[]);
 assert.ok(!Object.hasOwn(buildPortablePersonModel(state,{mode:'cognitive'}),'contextualSelfReports'));
 assert.ok(!Object.hasOwn(buildPortablePersonModel(state,{mode:'contextual'}),'cognitiveProcesses'));
});
test('scope is current and export does not write storage',()=>{
 const w=fixture(),rev=w.revision();
 w.execute('export.portable',{mode:'combined',confirmed:true});assert.equal(w.revision(),rev);
 const first=w.snapshot().activeProfile.id;
 w.execute('profiles.create',{name:'Another private name'});
 const p=w.execute('export.portable',{mode:'combined',confirmed:true});
 assert.ok(!JSON.stringify(p).includes(first));assert.ok(!JSON.stringify(p).includes('Another private name'));
 assert.throws(()=>buildPortablePersonModel({profileId:'a',assessmentProfile:{id:'b'}}));
});
