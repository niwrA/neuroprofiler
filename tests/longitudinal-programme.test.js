import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveCivil,calendar,createProgramme,transitionProgramme,attachAnchor,skipOccurrence,reviewProgramme,isProgramme,loadProgrammes,savedExposureSummary} from '../src/domain/longitudinal-programme.js';
import {RECALL_LENGTHS,RECALL_VARIANTS,RECALL_VERSION,scoreRecallTrial} from '../src/domain/sequence-recall.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
import {readFileSync} from 'node:fs';
const model=JSON.parse(readFileSync(new URL('../.capability-studio/workspace.json',import.meta.url),'utf8'));
const id='digit-recall.visual.self-paced.v1',id2='digit-recall.visual.reverse.self-paced.v1';
const created='2027-01-03T10:00:00.000Z',first='2027-01-04T07:00:00.000Z',end='2027-01-04T07:03:00.000Z';
const req={startDate:'2027-01-04',weeks:8,zone:'Europe/Amsterdam',weekdays:[1,3,5,7],localTimes:['08:00','13:00','20:00'],windowMinutes:30,protocolIds:[id]};
const make=(request=req)=>createProgramme({id:'programme-1',createdAt:created,request});
const ref=(recordId='r1',variantId=id,startedAt=first,recordedAt=end)=>({kind:'recall',recordId,variantId,version:RECALL_VERSION,startedAt,recordedAt});
const attach=(p,r,now=r.recordedAt,all=[p])=>attachAnchor(p,{occurrenceId:p.occurrences[0].id,kind:r.kind,recordId:r.recordId,now,confirmed:true},[r],all);
const review=(p,refs=[],now=end)=>reviewProgramme(p,refs,now);
test('independent model civil-time examples conform to actual timezone resolution',()=>{
 for(const s of model.capabilities.find(c=>c.id==='longitudinal.resolve-civil').scenarios)assert.deepEqual({resolved:resolveCivil(s.input.slot)},s.expected,s.name);
 assert.deepEqual(resolveCivil({date:'2027-04-04',time:'01:45',zone:'Australia/Lord_Howe'}),{status:'ambiguous',candidates:['2027-04-03T14:45:00.000Z','2027-04-03T15:15:00.000Z']});
});
test('96 stable slots, local clock preserved across DST, gaps and overlaps explicit',()=>{
 const p=make();assert.equal(p.occurrences.length,96);assert.equal(p.occurrences[0].plannedUtc,first);assert.ok(isProgramme(p));
 const spring=calendar({...req,startDate:'2027-03-22',weeks:4,weekdays:[7],localTimes:['02:30','08:00']});
 assert.equal(spring[0].resolution,'nonexistent');assert.equal(spring[0].plannedUtc,null);assert.equal(spring[1].plannedUtc,'2027-03-28T06:00:00.000Z');
 const fall=calendar({...req,startDate:'2027-10-25',weeks:4,weekdays:[7],localTimes:['02:30']});assert.equal(fall[0].resolution,'ambiguous');
 assert.throws(()=>make({...req,startDate:'2027-01-01'}));assert.throws(()=>make({...req,weekdays:[1,1]}));assert.throws(()=>make({...req,localTimes:['08:00','08:30']}));assert.throws(()=>make({...req,startDate:'2027-02-30'}));
});
test('explicit links resolve only required anchors; deleted or reused evidence is not complete',()=>{
 const p=make({...req,protocolIds:[id,id2]}),r=ref(),r2=ref('r2',id2),one=attach(p,r);
 assert.equal(review(one,[r]).occurrences[0].status,'partial');assert.equal(attach(one,r),one);
 const two=attachAnchor(one,{occurrenceId:p.occurrences[0].id,kind:'recall',recordId:r2.recordId,now:end,confirmed:true},[r,r2],[one]);
 assert.equal(review(two,[r,r2]).occurrences[0].status,'completed');assert.equal(review(two,[r]).occurrences[0].status,'partial');assert.equal(review(two,[r]).unresolvedLinks,1);assert.ok(isProgramme(two));
 assert.throws(()=>attach({...p,id:'other'},r,end,[two]));
 assert.throws(()=>attach(p,ref('old',id,created,created)));
 const later=ref('late',id,'2027-01-04T08:00:00.000Z','2027-01-04T08:05:00.000Z');
 const late=attach(make(),later);assert.equal(review(late,[later],later.recordedAt).occurrences[0].status,'late');
 assert.throws(()=>attach(make(),ref('next',id,'2027-01-04T11:40:00.000Z','2027-01-04T11:45:00.000Z')));
});
test('pause, resume, stop, missed and skip are distinct without scores',()=>{
 let p=make();assert.equal(review(p,[],created).counts.planned,96);assert.equal(review(p).occurrences[0].status,'due');assert.equal(review(p,[],'2027-01-04T08:00:00.000Z').occurrences[0].status,'missed');
 const skipped=skipOccurrence(p,{occurrenceId:p.occurrences[0].id,now:created,confirmed:true});assert.equal(review(skipped).occurrences[0].status,'skipped');assert.throws(()=>attach(skipped,ref()));
 p=transitionProgramme(p,{type:'pause',now:created,confirmed:true});assert.equal(review(p).occurrences[0].status,'paused');assert.throws(()=>attach(p,ref()));
 p=transitionProgramme(p,{type:'resume',now:'2027-01-04T10:00:00.000Z',confirmed:true});assert.equal(review(p,[],'2027-01-04T12:00:00.000Z').occurrences[0].status,'paused');
 p=transitionProgramme(p,{type:'stop',now:'2027-01-04T12:00:00.000Z',confirmed:true});assert.equal(review(p,[],'2027-01-04T12:00:00.000Z').occurrences[1].status,'stopped');assert.throws(()=>transitionProgramme(p,{type:'resume',now:'2027-01-04T13:00:00.000Z',confirmed:true}));assert.ok(isProgramme(p));
});
function fixture(){
 const bytes=new Map();let n=0,now=created,fail=false;
 const repository=createLocalProfileRepository({getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)});
 const options={repository,initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now};
 return {w:createLocalWorkspace(options),reload:()=>createLocalWorkspace(options),time:t=>now=t,fail:()=>fail=true,recover:()=>fail=false,repository};
}
function recall(recordId='r1'){
 const v=RECALL_VARIANTS[0];
 return {id:recordId,instrumentId:v.instrumentId,variantId:v.id,version:RECALL_VERSION,startedAt:first,recordedAt:end,consent:true,effort:'low',administration:{renderer:'synthetic',responseMethod:'keyboard'},trials:RECALL_LENGTHS.map((length,i)=>{const sequence=Array.from({length},(_,n)=>String(n+1));return {practice:i===0,sequence,response:[...sequence],...scoreRecallTrial(sequence,sequence)}})};
}
test('saved exposure reports incomplete history, excludes ambiguous duplicates and preserves practice counts',()=>{
 const r=recall();const e=savedExposureSummary({recallRecords:[r]});assert.equal(e.completeExposureHistory,false);assert.equal(e.entries[0].practiceTrials,1);assert.equal(e.entries[0].scoredTrials,6);assert.deepEqual(savedExposureSummary({recallRecords:[r,r]}).entries,[]);
});
test('workspace persists schedule and explicit links, refuses unconsented writes and isolates profiles',()=>{
 const f=fixture(),w=f.w;assert.throws(()=>w.execute('longitudinal.create',{request:req,confirmed:false}));
 const revision=w.revision();assert.equal(w.execute('longitudinal.preview',{request:req}).nominalCount,96);assert.equal(w.revision(),revision);
 f.fail();assert.throws(()=>w.execute('longitudinal.create',{request:req,confirmed:true}),/quota/);assert.equal(w.revision(),revision);f.recover();
 const p=w.execute('longitudinal.create',{request:req,confirmed:true});assert.equal(p.nominalCount,96);
 const collection=f.repository.read();collection.profiles[0].recallRecords=[recall()];f.repository.write(collection);f.time(end);const r=f.reload();
 const input={id:p.id,occurrenceId:p.occurrences[0].id,kind:'recall',recordId:'r1',confirmed:true};
 f.fail();assert.throws(()=>r.execute('longitudinal.attach',input),/quota/);f.recover();const linked=r.execute('longitudinal.attach',input);assert.equal(linked.counts.completed,1);
 const rev=r.revision();r.execute('longitudinal.attach',input);assert.equal(r.revision(),rev);
 const raw=r.execute('export.raw',{confirmed:true});assert.equal(raw.longitudinalProgrammes.length,1);assert.ok(!Object.hasOwn(r.execute('export.portable-preview',{mode:'combined'}),'longitudinalProgrammes'));
 const profile=r.snapshot().activeProfile.id;r.execute('profiles.create',{name:'B'});assert.deepEqual(r.execute('longitudinal.history').programmes,[]);r.execute('profiles.switch',{id:profile});assert.equal(r.execute('longitudinal.history').programmes[0].counts.completed,1);
 r.execute('recall.delete',{id:'r1',confirmed:true});assert.equal(r.execute('longitudinal.history').programmes[0].unresolvedLinks,1);
 r.execute('longitudinal.delete',{id:p.id,confirmed:true});assert.deepEqual(r.execute('longitudinal.history').programmes,[]);
});

test('early completed observation survives subsequent pause before nominal slot',()=>{
 const p=make(),early=ref('early',id,'2027-01-04T06:40:00.000Z','2027-01-04T06:45:00.000Z');
 const linked=attach(p,early),paused=transitionProgramme(linked,{type:'pause',now:'2027-01-04T06:50:00.000Z',confirmed:true});
 assert.ok(isProgramme(paused));assert.equal(review(paused,[early],first).occurrences[0].status,'completed');
});
test('no links for a task spanning a pause or windows that overlap after DST',()=>{
 const p=make(),paused=transitionProgramme(p,{type:'pause',now:'2027-01-04T07:01:00.000Z',confirmed:true});
 const resumed=transitionProgramme(paused,{type:'resume',now:'2027-01-04T07:02:00.000Z',confirmed:true});
 assert.throws(()=>attach(resumed,ref()));
 assert.throws(()=>calendar({...req,startDate:'2027-03-22',weeks:4,weekdays:[7],localTimes:['01:30','03:30'],windowMinutes:40}),/UTC windows overlap/);
});

test('plausible timezone-rule differences preserve frozen history without blocking unrelated UTC programmes',()=>{
 const f=fixture(),old=attach(make(),ref());
 // Simulate older timezone data: two later slots retained an hour distinct from today's Intl.
 for(const i of [25,26])old.occurrences[i].plannedUtc=new Date(Date.parse(old.occurrences[i].plannedUtc)-3600000).toISOString();
 assert.equal(isProgramme(old),false);
 const collection=f.repository.read();collection.profiles[0].longitudinalProgrammes=[old];
 collection.profiles[0].recallRecords=[recall(),recall('r2')];f.repository.write(collection);
 const w=f.reload(),history=w.execute('longitudinal.history');
 assert.equal(history.excludedCount,0);assert.deepEqual(history.programmes,[]);
 assert.deepEqual(history.timezoneReview,[{id:old.id,startDate:req.startDate,zone:req.zone,nominalCount:96}]);
 f.fail();assert.throws(()=>w.execute('longitudinal.create',{request:{...req,zone:'UTC',localTimes:['07:00']},confirmed:true}),/quota/);f.recover();
 const next=w.execute('longitudinal.create',{request:{...req,zone:'UTC',localTimes:['07:00']},confirmed:true});
 f.time(end);
 const link={id:next.id,occurrenceId:next.occurrences[0].id,kind:'recall',confirmed:true};
 assert.throws(()=>w.execute('longitudinal.attach',{...link,recordId:'r1'}),/already linked/);
 assert.equal(w.execute('longitudinal.attach',{...link,recordId:'r2'}).counts.completed,1);
 assert.throws(()=>w.execute('longitudinal.delete',{id:old.id,confirmed:true}),/timezone review/);
 assert.deepEqual(f.reload().execute('export.raw',{confirmed:true}).longitudinalProgrammes[0],old);
});
test('malformed dates and duplicated frozen identities are excluded, not treated as timezone review',()=>{
 const f=fixture(),bad=make(),collection=f.repository.read();bad.occurrences[0].plannedUtc='2027-01-03T07:00:00.000Z';
 collection.profiles[0].longitudinalProgrammes=[bad,{...bad}];f.repository.write(collection);
 const w=f.reload(),history=w.execute('longitudinal.history');
 assert.equal(history.excludedCount,2);assert.deepEqual(history.timezoneReview,[]);
 assert.throws(()=>w.execute('longitudinal.create',{request:req,confirmed:true}),/Resolve excluded programme/);
 assert.deepEqual(w.execute('export.raw',{confirmed:true}).longitudinalProgrammes,[bad,bad]);
});
