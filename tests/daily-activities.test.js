import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {executeDaily} from '../src/application/daily-activities.js';
import {homeStage} from '../src/experience/participant-navigation.js';
import {normalizeDashboardPreferences,defaultDashboardPreferences} from '../src/application/presentation-preferences.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2027-01-04T07:00:00.000Z';
const call=(capabilityId,input={},now=at)=>executeDaily({capabilityId,input,clock:()=>now});
test('daily catalogue is stable by day, detached, and has no puzzle answer or personal inference',()=>{
 const a=call('daily.catalog');assert.deepEqual(a,call('daily.catalog',{},'2027-01-04T22:00:00.000Z'));
 assert.notEqual(a.puzzle.id,call('daily.catalog',{},'2027-01-05T00:00:00.000Z').puzzle.id);
 assert.equal(a.personalized,false);assert.ok(!Object.hasOwn(a.puzzle,'answer'));a.puzzle.choices.length=0;assert.equal(call('daily.catalog').puzzle.choices.length,3);
});
test('independent modeled puzzle outcomes, unknown inputs refused',()=>{
 const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
 for(const s of model.capabilities.find(c=>c.id==='daily.answer-puzzle').scenarios)assert.deepEqual({feedback:call('daily.answer-puzzle',s.input.answer)},s.expected);
 assert.throws(()=>call('daily.answer-puzzle',{puzzleId:'order',choiceId:'bad'}));assert.throws(()=>call('daily.question',{id:'bad'}));assert.throws(()=>call('daily.catalog',{profile:'private'}));assert.equal(call('daily.question',{id:'focus'}).personalized,false);
});
test('welcome is optional and separate from any score; existing evidence gives daily entry',()=>{
 assert.equal(homeStage(), 'welcome');assert.equal(homeStage({},true),'resume');
 assert.equal(homeStage({},false,{welcomeDismissed:true}),'daily');assert.equal(homeStage({inquiryCount:1}),'daily');assert.equal(homeStage({momentCount:1}),'daily');assert.equal(homeStage({generalReported:true}),'daily');
 assert.equal(normalizeDashboardPreferences({...defaultDashboardPreferences(),welcomeDismissed:true}).welcomeDismissed,true);
 assert.equal(normalizeDashboardPreferences({...defaultDashboardPreferences(),welcomeDismissed:'true'}).welcomeDismissed,undefined);
});
test('daily queries do not mutate a scoped workspace; dismissal is explicit, durable and profile-specific',()=>{
 const bytes=new Map();let n=0;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)});
 const options={repository,initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at},w=createLocalWorkspace(options),rev=w.revision();
 const c=w.execute('daily.catalog');w.execute('daily.answer-puzzle',{puzzleId:c.puzzle.id,choiceId:c.puzzle.choices[0].id});w.execute('daily.question',{id:'focus'});assert.equal(w.revision(),rev);
 assert.throws(()=>w.execute('profile.save-presentation',{preferences:{...defaultDashboardPreferences(),welcomeDismissed:true},consent:false}));
 w.execute('profile.save-presentation',{preferences:{...defaultDashboardPreferences(),welcomeDismissed:true},consent:true});
 const r=createLocalWorkspace(options);assert.equal(r.snapshot().dashboardPreferences.welcomeDismissed,true);r.execute('profiles.create',{name:'B'});assert.equal(r.snapshot().dashboardPreferences.welcomeDismissed,undefined);
});
