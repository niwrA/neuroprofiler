import test from 'node:test';
import assert from 'node:assert/strict';
import {endocrineDefinition,createEndocrineRecord,isEndocrineRecord,endocrineHistory,ENDOCRINE_VERSION} from '../src/domain/endocrine-lifespan.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-07T09:00:00.000Z';
const base={id:'a',recordedAt:at,observedDate:'2026-12-07',stage:null,bleeding:null,hormonalContext:null,symptoms:{sleepDisruption:'moderate'},consent:true};
test('endocrine axes and timescales are explicit and use valid reference IDs',()=>{
 const d=endocrineDefinition();assert.equal(d.axes.length,5);assert.equal(d.timeScales.length,6);assert.ok(d.axes.every(a=>a.sources.every(id=>d.references.some(r=>r.id===id))&&a.timeScales.every(id=>d.timeScales.some(t=>t.id===id))));assert.equal(d.status,'general_mechanistic_background_not_fitted');
});
test('reproductive context is optional and its reported source is preserved',()=>{
 const r=createEndocrineRecord(base);assert.ok(isEndocrineRecord(r));assert.equal(r.stage,null);assert.equal(r.version,ENDOCRINE_VERSION);
 const stage={id:'perimenopause',source:'self_report'};const x=createEndocrineRecord({...base,stage,hormonalContext:'menopausal_therapy',symptoms:{vasomotor:'high',sleepDisruption:'moderate',cognitiveDifficulty:'uncertain'}});
 assert.deepEqual(x.stage,stage);assert.equal(x.hormonalContext,'menopausal_therapy');assert.equal(x.symptoms.cognitiveDifficulty,'uncertain');assert.ok(!('inferredStage' in x));assert.ok(!('cyclePhase' in x));
});
test('invalid dates, unsupported values, inferred stage and empty reports cannot be saved',()=>{
 for(const patch of [{observedDate:'2026-02-30'},{observedDate:'2026-12-09'},{stage:{id:'postmenopause',source:'calendar_inference'}},{stage:{id:'bad',source:'self_report'}},{bleeding:'ovulation'},{hormonalContext:'bad'},{symptoms:{estradiol:'high'}},{symptoms:{vasomotor:'bad'}},{symptoms:{vasomotor:'declined'}},{consent:false}])assert.throws(()=>createEndocrineRecord({...base,...patch}));
});
test('only explicit distinct onset dates form descriptive gaps; no stage propagation',()=>{
 const make=(id,observedDate,bleeding,stage=null)=>createEndocrineRecord({...base,id,observedDate,bleeding,stage});
 const a=make('a','2026-10-10','onset'),duplicate=make('a2','2026-10-10','onset'),spotting=make('s','2026-10-20','spotting'),b=make('b','2026-11-12','onset'),c=make('c','2026-12-07',null,{id:'perimenopause',source:'clinician_reported'});
 const h=endocrineHistory([a,duplicate,spotting,b,c]);assert.equal(h.recordCount,5);assert.equal(h.onsets.length,2);assert.equal(h.intervals.length,1);assert.equal(h.intervals[0].days,33);assert.deepEqual(h.intervals[0].fromRecordIds,['a','a2']);assert.equal(h.intervals[0].status,'reported_date_gap_not_cycle_length');assert.equal(h.records.find(r=>r.id==='b').stage,null);assert.equal(h.setting,'not_assigned');assert.equal(h.causalClaim,false);
});
test('history whitelists fields and deletion recomputes gaps without inference',()=>{
 const a=createEndocrineRecord({...base,id:'a',observedDate:'2026-10-10',bleeding:'onset'}),b=createEndocrineRecord({...base,id:'b',observedDate:'2026-11-10',bleeding:'onset'}),c=createEndocrineRecord({...base,id:'c',bleeding:'onset'});
 assert.equal(endocrineHistory([a,b,c]).intervals.length,2);
 const h=endocrineHistory([{...a,note:'private extra field'},c]);assert.equal(h.intervals[0].days,58);assert.ok(!JSON.stringify(h).includes('private extra field'));assert.equal(h.intervals[0].status,'reported_date_gap_not_cycle_length');
});
test('workspace record consent, raw export, failed save and active-profile scope are preserved',()=>{
 let n=0,fail=false;const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)};
 const w=createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at});
 const input={observedDate:base.observedDate,stage:{id:'postmenopause',source:'self_report'},bleeding:null,hormonalContext:null,symptoms:base.symptoms,consent:true},scores=w.snapshot().scores;
 assert.throws(()=>w.execute('endocrine.record',{...input,consent:false}));
 fail=true;assert.throws(()=>w.execute('endocrine.record',input),/quota/);assert.equal(w.execute('endocrine.history').recordCount,0);
 fail=false;const {id}=w.execute('endocrine.record',input);assert.deepEqual(w.snapshot().scores,scores);
 for(const contextId of ['self','work','all'])assert.equal(w.execute('model.overview',{contextId,topicId:'focus'}).coverage.unassignedEndocrineReports,1);
 assert.equal(w.execute('export.raw',{confirmed:true}).endocrineRecords.length,1);assert.equal(w.execute('export.raw',{confirmed:true}).physiologyRecords.length,0);assert.ok(!('endocrineRecords' in w.execute('export.summary')));
 assert.deepEqual(w.execute('export.definition',{definitionId:'endocrine'}),endocrineDefinition());
 const first=w.snapshot().activeProfile.id;w.execute('profiles.create',{name:'B'});assert.equal(w.execute('endocrine.history').recordCount,0);assert.throws(()=>w.execute('endocrine.delete',{id,confirmed:true}));w.execute('profiles.switch',{id:first});assert.equal(w.execute('endocrine.history').recordCount,1);w.execute('endocrine.delete',{id,confirmed:true});assert.equal(w.execute('endocrine.history').recordCount,0);
});
