import test from 'node:test';
import assert from 'node:assert/strict';
import {physiologyDefinition,createPhysiologyRecord,isPhysiologyRecord,physiologyHistory,simulateSleepPressure,PHYSIOLOGY_VERSION} from '../src/domain/physiological-regulation.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-07T09:00:00.000Z';
const base={id:'a',contextId:'self',recordedAt:at,reports:{hunger:'level_4',irritability:'level_3'},timing:{sleepMinutes24h:420,mealMinutes:180},glucose:null,consent:true};
const glucose={value:5.2,unit:'mmol/L',source:'fingerstick',measuredAt:'2026-12-07T08:55:00.000Z'};
test('physiology catalog identifies general systems and grounded reference IDs without personal estimates',()=>{
 const d=physiologyDefinition();assert.equal(d.version,PHYSIOLOGY_VERSION);assert.equal(d.systems.length,8);assert.ok(d.systems.every(s=>s.sources.every(id=>d.references.some(r=>r.id===id))));assert.equal(d.status,'biological_background_not_fitted');
});
test('hunger, irritability, timing and measured glucose retain independent provenance',()=>{
 const r=createPhysiologyRecord(base);assert.ok(isPhysiologyRecord(r));assert.equal(r.glucose,null);assert.equal(r.timing.mealMinutes,180);
 const m=createPhysiologyRecord({...base,glucose});assert.deepEqual(m.glucose,glucose);assert.equal(m.reports.hunger,'level_4');
 const only=createPhysiologyRecord({...base,reports:{},timing:{},glucose});assert.deepEqual(only.reports,{});assert.deepEqual(only.timing,{});
});
test('invalid times, inferred glucose, unknown fields and empty reports cannot be saved',()=>{
 for(const patch of [{reports:{dopamine:'level_4'}},{reports:{hunger:'bad'}},{timing:{sleepMinutes24h:1441}},{timing:{awakeMinutes:-1}},{glucose:{...glucose,source:'inferred'}},{glucose:{...glucose,measuredAt:'2026-12-07T10:00:00.000Z'}},{glucose:{...glucose,value:0}},{glucose:{...glucose,unit:'unknown'}},{consent:false},{reports:{hunger:'declined'},timing:{},glucose:null}])assert.throws(()=>createPhysiologyRecord({...base,...patch}));
});
test('co-report table excludes missing values and respects settings, without estimating glucose',()=>{
 const a=createPhysiologyRecord(base),b=createPhysiologyRecord({...base,id:'b',reports:{hunger:'level_4',irritability:'uncertain'}}),c=createPhysiologyRecord({...base,id:'c',contextId:'work',reports:{hunger:'level_2',irritability:'level_5'}});
 const d=physiologyHistory([a,b,c],{contextId:'self'});assert.equal(d.recordCount,2);assert.equal(d.jointlyReported,1);assert.equal(d.counts[3][2],1);assert.equal(d.counts[1][4],0);assert.equal(d.causalClaim,false);assert.equal(d.records[0].glucose,null);assert.equal(physiologyHistory([a,b,c]).jointlyReported,2);
});
test('illustrative sleep pressure is bounded, continuous at transition and mathematically correct',()=>{
 const d=simulateSleepPressure({initial:.25,wakeHours:16,sleepHours:8,wakeTau:18,sleepTau:4});
 assert.equal(d.status,'illustrative_not_personalized');assert.ok(d.points.every(p=>p.pressure>=0&&p.pressure<=1));assert.ok(d.peak>.25&&d.final<d.peak);assert.equal(d.peak,1-.75*Math.exp(-16/18));assert.equal(d.final,d.peak*Math.exp(-2));assert.equal(d.points.at(-1).hour,24);assert.equal(d.points.at(-1).pressure,d.final);
 assert.equal(simulateSleepPressure({initial:.4,wakeHours:0,sleepHours:0}).final,.4);assert.throws(()=>simulateSleepPressure({wakeTau:0}));assert.throws(()=>simulateSleepPressure({initial:1.1}));
});
test('workspace keeps physiological records local and separate, exports raw data only and handles failed saves',()=>{
 const bytes=new Map();let n=0,fail=false;const storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)};
 const w=createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at});
 const input={contextId:'self',reports:base.reports,timing:base.timing,glucose,consent:true},scores=w.snapshot().scores;
 fail=true;assert.throws(()=>w.execute('physiology.record',input),/quota/);assert.equal(w.execute('physiology.history',{contextId:'all'}).recordCount,0);
 fail=false;const {id}=w.execute('physiology.record',input);assert.deepEqual(w.snapshot().scores,scores);assert.equal(w.execute('model.overview',{contextId:'self',topicId:'focus'}).coverage.physiology,1);assert.equal(w.execute('export.raw',{confirmed:true}).physiologyRecords.length,1);assert.ok(!('physiologyRecords' in w.execute('export.summary')));assert.equal(w.execute('export.raw',{confirmed:true}).dynamicMoments.length,0);
 const first=w.snapshot().activeProfile.id;w.execute('profiles.create',{name:'B'});assert.equal(w.execute('physiology.history',{contextId:'all'}).recordCount,0);assert.throws(()=>w.execute('physiology.delete',{id,confirmed:true}));w.execute('profiles.switch',{id:first});assert.equal(w.execute('physiology.history',{contextId:'all'}).recordCount,1);w.execute('physiology.delete',{id,confirmed:true});assert.equal(w.execute('physiology.history',{contextId:'all'}).recordCount,0);
});
