import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeAnchorStart,appendAnchorStart,reviewAnchorStarts,loadAnchorStarts} from '../src/domain/anchor-start-exposure.js';
import {RECALL_VERSION} from '../src/domain/sequence-recall.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2027-01-04T07:00:00.000Z',variantId='digit-recall.visual.self-paced.v1';
const administration={renderer:'synthetic',responseMethod:'keyboard'};
const marker=makeAnchorStart({id:'s1',kind:'recall',version:RECALL_VERSION,variantId,startedAt:at,administration});
test('start markers are unique, validated, separate from outcomes, and join only exact saved evidence',()=>{
 const raw=appendAnchorStart({},marker);
 assert.deepEqual(raw,[marker]);assert.throws(()=>appendAnchorStart({anchorExposureStarts:raw},marker));
 assert.throws(()=>appendAnchorStart({anchorExposureStarts:null},marker));
 assert.deepEqual(loadAnchorStarts({anchorExposureStarts:[marker,marker]}),[]);
 const profile={anchorExposureStarts:raw},saved={...marker,recordId:marker.id};
 assert.equal(reviewAnchorStarts(profile,[saved]).starts[0].resultStatus,'saved_result_available');
 assert.equal(reviewAnchorStarts(profile,[{...saved,administration:{...administration,responseMethod:'touch'}}]).starts[0].resultStatus,'no_matching_saved_result');
 assert.equal(reviewAnchorStarts(profile,[]).starts[0].resultStatus,'no_matching_saved_result');
 assert.throws(()=>makeAnchorStart({...marker,variantId:'unsupported'}));
});
test('independent model examples preserve state on no consent or duplicate marker',()=>{
 const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
 for(const s of model.capabilities.find(c=>c.id==='longitudinal.record-anchor-start').scenarios){
  const before=s.input.before.markers;let actual;
  if(!s.input.request.confirmed)actual={after:{markers:before},decision:{status:'not_requested'}};
  else try{actual={after:{markers:appendAnchorStart({anchorExposureStarts:before},s.input.request.marker)},decision:{status:'saved'}}}catch{actual={after:{markers:before},decision:{status:'rejected'}}}
  assert.deepEqual(actual,s.expected,s.name);
 }
});
function fixture(){
 const bytes=new Map();let n=0,fail=false;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)});
 const options={repository,initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at};
 return {w:createLocalWorkspace(options),reload:()=>createLocalWorkspace(options),fail:()=>fail=true,recover:()=>fail=false,repository};
}
const input={variantId,administration,confirmed:true};
test('opt-in is durable before recall stimulus; failure does not publish session; discard and reload retain only marker',()=>{
 const f=fixture(),w=f.w;
 const a=w.execute('recall.start',input);w.execute('recall.cancel',{sessionId:a.id,confirmed:true});
 assert.equal(w.execute('longitudinal.exposures').starts.length,0);
 f.fail();assert.throws(()=>w.execute('recall.start',{...input,recordExposure:true}),/quota/);
 assert.equal(w.execute('recall.current').session,null);f.recover();
 const b=w.execute('recall.start',{...input,recordExposure:true});
 assert.equal(w.execute('longitudinal.exposures').starts[0].id,b.id);
 w.execute('recall.cancel',{sessionId:b.id,confirmed:true});
 const r=f.reload();assert.equal(r.execute('longitudinal.exposures').starts[0].resultStatus,'no_matching_saved_result');
 assert.equal(r.execute('longitudinal.exposures').entries.length,0);
 assert.equal(r.execute('export.raw',{confirmed:true}).anchorExposureStarts.length,1);
 assert.ok(!JSON.stringify(r.execute('export.portable-preview',{mode:'combined'})).includes(b.id));
 const original=r.snapshot().activeProfile.id;r.execute('profiles.create',{name:'B'});
 assert.equal(r.execute('longitudinal.exposures').starts.length,0);r.execute('profiles.switch',{id:original});
 assert.throws(()=>r.execute('longitudinal.clear-anchor-starts',{confirmed:false}));
 r.execute('longitudinal.clear-anchor-starts',{confirmed:true});
 assert.equal(r.execute('longitudinal.exposures').starts.length,0);
});
test('response start marker is committed before waiting state and survives discard',()=>{
 const {w}=fixture();
 const s=w.execute('response.start',{variantId:'simple-visual.v1',administration:{renderer:'vue-response-v1',inputMethod:'keyboard',deviceContext:'not_reported',timingMethod:'browser-frame-callback-to-input-handler.v1'},confirmed:true,recordExposure:true});
 assert.equal(s.phase,'waiting');assert.equal(w.execute('longitudinal.exposures').starts[0].id,s.id);
 w.execute('response.cancel',{sessionId:s.id,confirmed:true});assert.equal(w.execute('longitudinal.exposures').starts.length,1);
});
