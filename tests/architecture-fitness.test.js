import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {CAPABILITIES,createWorkspaceCapabilities} from '../src/application/workspace-capabilities.js';
import {RECORD_COMMANDS,ASSESSMENT_QUERY} from '../src/application/record-commands.js';
const source=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('application and domain code do not import Vue or use browser storage or DOM APIs',()=>{
 for(const dir of ['src/application','src/domain'])for(const name of readdirSync(new URL('../'+dir+'/',import.meta.url)).filter(n=>n.endsWith('.js'))){
  const code=source(dir+'/'+name);
  assert.doesNotMatch(code,/from\s+['"]vue['"]|\b(?:localStorage|sessionStorage|document|window)\s*\.[A-Za-z_$]/,dir+'/'+name);
 }
});
test('migrated domain record constructors are not called from UI',()=>{
 const paths=['src/App.vue',...readdirSync(new URL('../src/components/',import.meta.url)).filter(n=>n.endsWith('.vue')).map(n=>'src/components/'+n)];
 for(const path of paths)assert.doesNotMatch(source(path),/\b(?:createMoment|appendMoment|createFacetSession|appendFacetSession|createResearchSession|addResearchSession|createObservation|createContextSession|createObservationPlan|stopObservationPlan)\s*\(/,path);
});
test('all migrated operations are registered in the same discoverable catalog',()=>{
 assert.equal(new Set(CAPABILITIES.map(c=>c.id)).size,CAPABILITIES.length);
 for(const contract of [...RECORD_COMMANDS,ASSESSMENT_QUERY])assert.ok(CAPABILITIES.some(c=>c.id===contract.id));
 const calls=[];
 const api=createWorkspaceCapabilities({readActive:()=>({profileId:'p',assessmentProfile:{id:'p'},availableContexts:[{id:'self'}],moments:[{id:'x'}]}),persistMoments:()=>{},commitProfilePatch:(id,patch)=>calls.push({id,patch})});
 const instrument=api.execute('assessment.describe',{contextId:'self'});
 assert.equal(instrument.items.length,22);
 api.execute('observation.delete-moment',{id:'x',confirmed:true});
 assert.deepEqual(calls,[{id:'p',patch:{dynamicMoments:[]}}]);
});

test('no UI-side storage calls, deep autosave watchers or domain analysis execution in migrated views',()=>{
 const paths=['src/App.vue',...readdirSync(new URL('../src/components/',import.meta.url)).filter(n=>n.endsWith('.vue')).map(n=>'src/components/'+n)];
 for(const path of paths){
  const code=source(path);
  assert.doesNotMatch(code,/\b(?:localStorage|sessionStorage)\s*\.(?:setItem|removeItem|getItem)\b/,path);
  assert.doesNotMatch(code,/\b(?:evaluatePersonalModels|evaluateRelation|reviewObservationPlan|observedTimeline|observedTransitions|simultaneousReports|summarizeFacets|researchSummary|inspectQuestion|auditPersonalData)\s*\(/,path);
 }
 assert.doesNotMatch(source('src/App.vue'),/watch\((?:scores|assessmentAnswers|contextAnswers|contextIntake|contextWeights|contextScores|observations|contextSessions)\s*,/);
});
test('application and domain do not depend on experience renderers or adapters',()=>{
 for(const dir of ['src/application','src/domain'])for(const name of readdirSync(new URL('../'+dir+'/',import.meta.url)).filter(n=>n.endsWith('.js')))assert.doesNotMatch(source(dir+'/'+name),/from\s+['"][^'"]*\/(?:experience|components|adapters)\//,dir+'/'+name);
});

test('Vue shell does not own persistent record collections or storage transaction code',()=>{
 const app=source('src/App.vue');
 assert.doesNotMatch(app,/\b(?:persistProfilePatch|commitProfileCollection|hydrateProfileView|initializeProfiles|createWorkspaceCapabilities)\b/);
 assert.doesNotMatch(app,/const\s+(?:profiles|observations|contextSessions|researchSessions|facetSessions|dynamicMoments|observationPlans|scores|contextScores|contextWeights)\s*=\s*(?:ref|reactive)\(/);
 const runtime=source('src/adapters/local-workspace.js');
 assert.doesNotMatch(runtime,/from\s+['"]vue['"]|\b(?:window|document|localStorage)\s*\./);
});
