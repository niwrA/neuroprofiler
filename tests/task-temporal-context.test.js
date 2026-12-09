import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {captureTemporalContext,isTemporalContext,temporalContextView} from '../src/domain/task-temporal-context.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2027-01-04T07:00:00.000Z',request={zone:'Europe/Amsterdam',minutesSinceWaking:120};
test('independent temporal examples conform to actual timezone resolution',()=>{
 const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
 for(const s of model.capabilities.find(c=>c.id==='longitudinal.capture-temporal-context').scenarios){
  const {startedAt,...input}=s.input.request;let actual;
  try{const context=captureTemporalContext(input,startedAt);actual={outcome:{status:context?'captured':'not_reported',context}}}catch{actual={outcome:{status:'rejected',context:null}}}
  assert.deepEqual(actual,s.expected,s.name);
 }
});
test('unknowns stay unknown; historical offsets are frozen and malformed data is distinguishable',()=>{
 const c=captureTemporalContext(request,at);
 assert.ok(isTemporalContext(c,at));
 assert.ok(isTemporalContext({...c,zone:'Retired/Zone'},at)); // frozen historic provenance, not current database revalidation
 assert.equal(temporalContextView({startedAt:at}).status,'not_reported');
 assert.equal(temporalContextView({startedAt:at,temporalContext:{...c,offsetMinutes:0}}).status,'invalid');
 assert.throws(()=>captureTemporalContext({...request,minutesSinceWaking:-1},at));
 assert.throws(()=>captureTemporalContext({...request,minutesSinceWaking:1.5},at));
 assert.throws(()=>captureTemporalContext({...request,other:true},at));
 assert.equal(captureTemporalContext({zone:null,minutesSinceWaking:0},at).minutesSinceWaking,0);
});
function fixture(){
 const bytes=new Map();let n=0,now=at;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)});
 const options={repository,initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now};
 return {w:createLocalWorkspace(options),repository,reload:()=>createLocalWorkspace(options),time:t=>now=t};
}
const input={variantId:'digit-recall.visual.self-paced.v1',administration:{renderer:'synthetic',responseMethod:'keyboard'},confirmed:true};
function completeRecall(w,s){
 let digits=[];
 while(s.phase!=='complete'){
  const base={sessionId:s.id,token:s.token};
  if(s.phase==='present'){digits.push(s.digit);s=w.execute('recall.advance',base);}
  else if(s.phase==='respond'){s=w.execute('recall.submit',{...base,response:digits});digits=[];}
  else if(s.phase==='feedback'){s=w.execute('recall.next',base);}
  else throw Error('Unexpected phase '+s.phase);
 }
 return w.execute('recall.finish',{sessionId:s.id,effort:'low',consent:true});
}
test('time context is captured at start, discarded if unsaved, and stored only with confirmed result',()=>{
 const f=fixture(),w=f.w;
 assert.throws(()=>w.execute('recall.start',{...input,temporalContext:{zone:'Invalid/Zone',minutesSinceWaking:null}}));
 assert.equal(w.execute('recall.current').session,null);
 const discarded=w.execute('recall.start',{...input,temporalContext:request,recordExposure:true});
 w.execute('recall.cancel',{sessionId:discarded.id,confirmed:true});
 const raw=w.execute('export.raw',{confirmed:true});
 assert.equal(raw.recallRecords.length,0);assert.ok(!Object.hasOwn(raw.anchorExposureStarts[0],'temporalContext'));
 const s=w.execute('recall.start',{...input,temporalContext:request});
 f.time('2027-01-04T08:00:00.000Z');completeRecall(w,s);
 const r=f.reload(),saved=r.execute('export.raw',{confirmed:true}).recallRecords[0];
 assert.deepEqual(saved.temporalContext,captureTemporalContext(request,at));
 assert.equal(r.execute('longitudinal.exposures').entries[0].temporalContext.status,'recorded');
 const portable=JSON.stringify(r.execute('export.portable-preview',{mode:'combined'}));
 assert.ok(!portable.includes('Europe/Amsterdam'));assert.ok(!portable.includes('minutesSinceWaking'));assert.ok(!portable.includes('2027-01-04T08:00'));
 const collection=f.repository.read();collection.profiles[0].recallRecords[0].temporalContext.offsetMinutes=0;f.repository.write(collection);
 const view=f.reload().execute('longitudinal.exposures');
 assert.equal(view.entries.length,1);assert.equal(view.entries[0].temporalContext.status,'invalid');
});
test('response validation refuses bad time context before task start; omission is independent',()=>{
 const {w}=fixture(),base={variantId:'simple-visual.v1',administration:{renderer:'vue-response-v1',inputMethod:'keyboard',deviceContext:'not_reported',timingMethod:'browser-frame-callback-to-input-handler.v1'},confirmed:true};
 assert.throws(()=>w.execute('response.start',{...base,temporalContext:{zone:null,minutesSinceWaking:-1}}));
 const s=w.execute('response.start',base);assert.equal(s.phase,'waiting');w.execute('response.cancel',{sessionId:s.id,confirmed:true});
});
