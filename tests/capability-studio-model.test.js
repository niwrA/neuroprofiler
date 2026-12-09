import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';

const manifestUrl=new URL('../.capability-studio/manifest.json',import.meta.url);
const manifest=JSON.parse(readFileSync(manifestUrl,'utf8'));
assert.equal(manifest.version,1);
assert.equal(manifest.workspaceId,'niwra.neuroprofiler');
assert.equal(manifest.workspace,'workspace.json');
const model=JSON.parse(readFileSync(new URL(manifest.workspace,manifestUrl),'utf8'));
const terms=new Map(model.terms.map(t=>[t.id,t])),caps=new Map(model.capabilities.map(c=>[c.id,c]));
const journeys=new Map(model.journeys.map(j=>[j.id,j]));
const termPrefix='urn:capability-studio:term:';
const canonical=v=>JSON.stringify(v,(_k,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
function unique(items,key){assert.equal(new Set(items.map(x=>x[key])).size,items.length,'Duplicate '+key)}
function resolveType(id){assert.ok(terms.has(id),'Unknown term '+id)}
function bindings(inputs,steps,outputs){
 const external=new Map(inputs.map(p=>[p.name,p.type])),previous=new Map();
 for(const step of steps){
  const c=caps.get(step.capability);assert.ok(c,step.capability);assert.ok(!previous.has(step.id),'Duplicate step '+step.id);
  assert.deepEqual(Object.keys(step.bindings).sort(),c.input.map(p=>p.name).sort());
  for(const port of c.input){
   const b=step.bindings[port.name];
   const type=b.from==='external'?external.get(b.key):previous.get(b.step)?.output.find(p=>p.name===b.key)?.type;
   assert.equal(type,port.type,step.id+'.'+port.name);
  }
  previous.set(step.id,c);
 }
 for(const p of outputs??[])resolveType(p.type);
}
test('portable specification has stable resolved identities, terms, typed journey bindings and presentation references',()=>{
 assert.equal(model.version,1);
 for(const rows of [model.terms,model.capabilities,model.journeys,model.roles,model.profiles,model.applications])unique(rows,'id');
 function refs(value){
  if(!value||typeof value!=='object')return;
  if(typeof value.$ref==='string'&&value.$ref.startsWith(termPrefix))resolveType(decodeURIComponent(value.$ref.slice(termPrefix.length)));
  for(const item of Object.values(value))refs(item);
 }
 for(const t of model.terms){assert.ok(t.id.includes('.'));assert.equal(t.schema.type,'object');refs(t.schema)}
 for(const c of model.capabilities){
  for(const ports of [c.input,c.output]){unique(ports,'name');ports.forEach(p=>resolveType(p.type))}
  assert.ok(model.categories.includes(c.category));assert.ok(c.evidence?.length);
  for(const child of c.children)assert.ok(caps.has(child));
  if(c.composition)bindings(c.input,c.composition.steps,c.output);
 }
 const roleIds=new Set(model.roles.map(r=>r.id));
 for(const j of model.journeys){for(const id of j.roleIds??[])assert.ok(roleIds.has(id));j.external.forEach(p=>resolveType(p.type));bindings(j.external,j.steps)}
 const profileIds=new Set(model.profiles.map(p=>p.id));
 for(const app of model.applications){
  for(const id of app.journeys)assert.ok(journeys.has(id));for(const id of app.profiles)assert.ok(profileIds.has(id));
  if(!app.presentation)continue;
  const views=new Set(app.presentation.views.map(v=>v.id));assert.ok(views.has(app.presentation.initialView));
  for(const v of app.presentation.views){unique(v.controls,'id');for(const c of v.controls){if(c.journey)assert.ok(app.journeys.includes(c.journey));if(c.capability)assert.ok(caps.has(c.capability))}}
  for(const t of app.presentation.transitions){assert.ok(views.has(t.to));for(const v of t.from)assert.ok(views.has(v))}
 }
});

// This is a deliberately bounded independent evaluator of the reference subset used here.
// It is not Capability Studio's validator, and never executes imported arbitrary code.
const read=(value,path)=>path.reduce((x,k)=>x&&Object.hasOwn(x,k)?x[k]:undefined,value);
function condition(c,input){
 if(c.all)return c.all.every(x=>condition(x,input));
 if(c.any)return c.any.some(x=>condition(x,input));
 if(c.not)return !condition(c.not,input);
 assert.equal(c.source.from,'external');
 const value=read(input[c.source.key],c.path);
 if(c.op==='exists')return value!==undefined;
 if(Object.hasOwn(c,'equals'))return value===c.equals;
 throw Error('Unsupported condition in test');
}
function expression(e,input){
 const ev=x=>expression(x,input);
 switch(e.op){
 case 'literal':return structuredClone(e.value);
 case 'read':return read(input[e.port],e.path);
 case 'object':return Object.fromEntries(Object.entries(e.fields).map(([k,v])=>[k,ev(v)]));
 case 'count':return ev(e.items).length;
 case 'multiply':return ev(e.left)*ev(e.right);
 case 'if':return ev(condition(e.condition,input)?e.then:e.otherwise);
 default:throw Error('Unsupported expression '+e.op);
 }
}
function reference(c,input){
 if(c.derivation)return Object.fromEntries(Object.entries(c.derivation.outputs).map(([k,e])=>[k,expression(e,input)]));
 if(c.decision)return {[c.decision.result.port]:{[c.decision.result.property]:condition(c.decision.condition,input)}};
 throw Error('Not a reference capability '+c.id);
}
test('all declared decision and derivation scenarios independently replay; counts are not ability scores',()=>{
 let checked=0;
 for(const c of model.capabilities.filter(c=>c.decision||c.derivation)){
  assert.ok(c.scenarios.length,c.id);
  for(const scenario of c.scenarios){assert.deepEqual(reference(c,scenario.input),scenario.expected,c.id+' '+scenario.name);checked++}
 }
 assert.ok(checked>=16);
});
test('declared reference-only journeys replay from external inputs, not expected outputs',()=>{
 let checked=0;
 for(const j of model.journeys.filter(j=>j.scenarios?.length)){
  for(const scenario of j.scenarios){
   const actual=new Map();
   for(const step of j.steps){
    const c=caps.get(step.capability);
    const input=Object.fromEntries(Object.entries(step.bindings).map(([k,b])=>[k,b.from==='external'?scenario.external[b.key]:actual.get(b.step)[b.key]]));
    const output=reference(c,input);actual.set(step.id,output);
    const expected=scenario.expected?.[step.id];if(expected?.output)assert.deepEqual(output,expected.output,j.id);
    if(expected?.state)assert.equal(expected.state,'simulated');
   }
   checked++;
  }
 }
 assert.ok(checked>=4);
});
test('expected refusal examples preserve local state and contain no exported payload',()=>{
 for(const c of model.capabilities.filter(c=>c.action)){
  for(const scenario of c.scenarios){
   for(const transition of c.action.transitions){
    if(transition.changesWhen&&!condition(transition.changesWhen,scenario.expected))assert.equal(canonical(scenario.input[transition.before]),canonical(scenario.expected[transition.after]));
   }
  }
 }
 const refused=caps.get('export.confirm').scenarios.find(s=>s.expected.outcome.status==='rejected');assert.ok(refused);assert.ok(!Object.hasOwn(refused.expected.outcome,'model'));
});
function workspace(){
 const bytes=new Map();let seq=0;
 return createLocalWorkspace({repository:createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)}),initialName:'Synthetic local profile',newProfileId:()=> 'synthetic-'+(++seq),clock:()=> '2026-01-01T10:00:00.000Z'});
}
const mapping={
 'evidence.acquire':['workspace.summary','model.overview'],
 'evidence.store':['observation.record-moment'],
 'model.interpret':['model.explanations'],
 'measure.pre-task':['cognition.pre-task-options'],
 'measure.recall':['recall.start','recall.finish'],
 'measure.response':['response.start','response.finish'],
 'measure.pattern':['pattern.start','pattern.finish'],
 'measure.acquisition':['learning.start','learning.finish'],
 'measure.delayed':['learning.resume','learning.finish'],
 'measure.inquiry':['inquiry.start','inquiry.finish'],
 'measure.physiology':['physiology.record'],
 'measure.endocrine':['endocrine.record'],
 'measure.summary':['cognition.performance'],
 'export.preview':['export.portable-preview'],
 'export.confirm':['export.portable'],
 'profile.list':['profiles.list'],
 'profile.create':['profiles.create'],
 'profile.switch':['profiles.switch'],
 'profile.erase':['profiles.delete','profiles.reset'],
 'research.inspect':['research.review-plans'],
 'research.audit':['evidence.audit'],
 'export.private':['export.raw'],
 'longitudinal.plan':['longitudinal.create','longitudinal.preview'],
 'longitudinal.link':['longitudinal.attach'],
 'longitudinal.transition':['longitudinal.transition'],
 'longitudinal.review':['longitudinal.history'],
 'longitudinal.exposures':['longitudinal.exposures'],
 'longitudinal.resolve-civil':['longitudinal.preview'],
 'longitudinal.skip':['longitudinal.skip']
};
test('observed specification slices resolve to actual registered capability IDs, not inferred implementation conformance',()=>{
 const ids=new Set(workspace().describe().map(c=>c.id));
 const observed=model.capabilities.filter(c=>c.status==='observed').map(c=>c.id).sort();
 assert.deepEqual(Object.keys(mapping).sort(),observed);
 for(const [id,list] of Object.entries(mapping))for(const actual of list)assert.ok(ids.has(actual),id+': '+actual);
});
test('actual portable preview and confirmation match the modeled envelope for empty synthetic scope',()=>{
 const w=workspace(),revision=w.revision();
 const project=payload=>({format:payload.format,schemaVersion:payload.schemaVersion,mode:payload.mode,evidenceStatus:payload.evidenceStatus,anonymityGuaranteed:payload.privacy.anonymityGuaranteed,includedSections:['cognitiveProcesses','contextualSelfReports'].filter(k=>Object.hasOwn(payload,k))});
 const expected=caps.get('export.confirm').scenarios.find(s=>s.expected.outcome.status==='prepared').expected.outcome.model;
 const preview=w.execute('export.portable-preview',{mode:'cognitive'});
 assert.deepEqual(project(preview),expected);
 assert.throws(()=>w.execute('export.portable',{mode:'cognitive',confirmed:false}));
 assert.deepEqual(project(w.execute('export.portable',{mode:'cognitive',confirmed:true})),expected);
 assert.equal(w.revision(),revision);
});
