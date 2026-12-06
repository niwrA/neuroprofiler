import test from 'node:test';
import assert from 'node:assert/strict';
import {CORE,TOPICS,ITEMS,inquiryCatalog,selectedItems,suggestedTopics,isInquiryRecord,inquiryEvidence} from '../src/domain/functional-inquiry.js';
import {createInquiryController} from '../src/application/inquiry-session.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const now='2026-12-06T09:00:00.000Z';
function fixture(){const bytes=new Map();let n=0,fail=false;const storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('quota');bytes.set(k,v)},removeItem:k=>bytes.delete(k)};const create=()=>createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>now});return {w:create(),create,fail:()=>fail=true,recover:()=>fail=false}}
const answer=(w,s,responseId='often')=>w.execute('inquiry.answer',{sessionId:s.id,itemId:s.item.id,responseId});
const common=w=>{let s=w.execute('inquiry.start',{contextId:'self'});for(let i=0;i<CORE.length;i++)s=answer(w,s,i===0?'varies':i===1?'uncertain':i===2?'declined':'often');return s};
const select=(w,s,topicIds=[])=>w.execute('inquiry.select',{sessionId:s.id,topicIds});
test('all original topics are represented by distinct versioned facets, with no numerical response values',()=>{assert.equal(CORE.length,22);assert.equal(ITEMS.length,66);assert.equal(new Set(ITEMS.map(i=>i.id)).size,66);assert.equal(inquiryCatalog().status,'unvalidated_exploratory');assert.ok(ITEMS.every(i=>i.options.every(o=>typeof o.value==='string')));assert.throws(()=>selectedItems(['focus','focus']));assert.throws(()=>selectedItems(TOPICS.slice(0,5).map(t=>t.id)));});
test('variation and uncertainty are recommendations only, and no core questions are skipped',()=>{const {w}=fixture(),s=common(w);assert.equal(s.phase,'select');assert.equal(s.answeredCount,22);assert.equal(s.suggestions[0].id,'focus');assert.equal(s.suggestions[1].id,'switching');assert.equal(w.revision(),0);assert.equal(select(w,s).phase,'ready')});
test('follow-up selection records exact path, no fabricated answers, and no legacy score changes',()=>{const {w,create}=fixture(),before=w.snapshot().scores;let s=select(w,common(w),['sociability','starting']);assert.equal(s.total,4);for(const v of ['often','sometimes','never','not_applicable'])s=answer(w,s,v);assert.equal(s.phase,'ready');w.execute('inquiry.finish',{sessionId:s.id,consent:true});assert.deepEqual(w.snapshot().scores,before);const r=create().execute('export.raw',{confirmed:true});assert.equal(r.observations.length,0);assert.equal(r.inquiryRecords[0].responses.length,26);assert.ok(isInquiryRecord(r.inquiryRecords[0]));assert.ok(!('inquiryRecords' in w.execute('export.summary')));const evidence=w.execute('inquiry.evidence',{contextId:'self',relationId:'effort-energy'});assert.equal(evidence.causalClaim,false);const items=evidence.groups[0].items;assert.equal(items.find(i=>i.itemId==='focus.core.v1').status,'variable');assert.equal(items.find(i=>i.itemId==='focus.a.v1').status,'not_administered');assert.equal(items.find(i=>i.itemId==='sociability.a.v1').responseId,'often');assert.ok(!isInquiryRecord({...r.inquiryRecords[0],responses:r.inquiryRecords[0].responses.slice(1)}));});
test('changing follow-up path discards previously administered follow-up answers',()=>{const {w}=fixture();let s=select(w,common(w),['focus']);s=answer(w,s);s=w.execute('inquiry.previous',{sessionId:s.id});s=w.execute('inquiry.previous',{sessionId:s.id});assert.equal(s.phase,'select');s=select(w,s,['memory']);assert.equal(s.answeredCount,22);assert.equal(s.item.id,'memory.a.v1');});
test('stale responses, invalid values and overlapping sessions are rejected',()=>{const {w}=fixture();const s=w.execute('inquiry.start',{contextId:'self'}),next=answer(w,s);assert.throws(()=>answer(w,s));assert.throws(()=>answer(w,next,'invalid'));assert.throws(()=>w.execute('assessment.start',{contextId:'self'}));assert.throws(()=>w.execute('inquiry.finish',{sessionId:s.id,consent:true}));w.execute('inquiry.cancel',{sessionId:s.id,confirmed:true});assert.equal(w.revision(),0);});
test('storage failure leaves inquiry ready and profile switching invalidates drafts',()=>{const f=fixture(),w=f.w,s=select(w,common(w));f.fail();assert.throws(()=>w.execute('inquiry.finish',{sessionId:s.id,consent:true}),/quota/);assert.equal(w.execute('inquiry.current').session.phase,'ready');f.recover();w.execute('inquiry.finish',{sessionId:s.id,consent:true});const first=w.snapshot().activeProfile.id;w.execute('inquiry.start',{contextId:'self'});w.execute('profiles.create',{name:'B'});assert.equal(w.execute('inquiry.current').session,null);assert.equal(w.execute('inquiry.history').records.length,0);w.execute('profiles.switch',{id:first});assert.equal(w.execute('inquiry.history').records.length,1);const id=w.execute('inquiry.history').records[0].id;w.execute('inquiry.delete',{id,confirmed:true});assert.equal(w.execute('inquiry.history').records.length,0);});
test('sparse follow-up selection fails before mutating the active inquiry',()=>{
 const {w}=fixture(),s=common(w);
 assert.throws(()=>select(w,s,new Array(1)),/distinct topics/);
 assert.throws(()=>select(w,s,['focus',,'memory']),/distinct topics/);
 assert.deepEqual(w.execute('inquiry.current').session,s);
 assert.equal(select(w,s,['focus']).item.id,'focus.a.v1');
});
test('sparse or null saved responses cannot masquerade as answered items',()=>{
 const {w}=fixture(),s=select(w,common(w));
 w.execute('inquiry.finish',{sessionId:s.id,consent:true});
 const [saved]=w.execute('export.raw',{confirmed:true}).inquiryRecords;
 const responses=[...saved.responses];
 delete responses[0];
 assert.equal(isInquiryRecord({...saved,responses}),false);
 responses[0]=null;
 assert.equal(isInquiryRecord({...saved,responses}),false);
});
test('latest inquiry evidence compares timestamp instants and prefers the later append on a tie',()=>{
 const {w}=fixture(),s=select(w,common(w));
 w.execute('inquiry.finish',{sessionId:s.id,consent:true});
 const [saved]=w.execute('export.raw',{confirmed:true}).inquiryRecords;
 const older={...saved,id:'older',recordedAt:'2026-12-06T14:00:00+04:00'};
 const newer={...saved,id:'newer',recordedAt:'2026-12-06T11:00:00Z'};
 const appended={...saved,id:'appended',recordedAt:'2026-12-06T06:00:00-05:00'};
 assert.equal(inquiryEvidence([older,newer,appended],{}).groups[0].id,'appended');
});

test('controller appends to raw history without discarding excluded records and protects dirty deletion',()=>{
 const unknown={version:'future-1',id:'future',responses:[]};
 const controller=createInquiryController({newId:()=> 'new'});
 const state={profileId:'a',availableContexts:[{id:'self'}],rawProfile:{inquiryRecords:[unknown]},inquiryRecords:[]};
 const commit=(id,patch)=>{assert.equal(id,'a');state.rawProfile.inquiryRecords=patch.inquiryRecords};
 const w={execute:(capabilityId,input={})=>controller.execute({state,capabilityId,input,commit,clock:()=>now})};
 let s=select(w,common(w));
 w.execute('inquiry.finish',{sessionId:s.id,consent:true});
 assert.equal(state.rawProfile.inquiryRecords.length,2);
 assert.deepEqual(state.rawProfile.inquiryRecords[0],unknown);
 assert.deepEqual(w.execute('inquiry.history').records.map(r=>r.id),['new']);
 assert.throws(()=>w.execute('inquiry.delete',{id:'new',confirmed:true}),/no records were overwritten/);
 assert.equal(state.rawProfile.inquiryRecords.length,2);
});
test('returning to the same follow-up path preserves answers shown for review',()=>{
 const {w}=fixture();
 let s=select(w,common(w),['focus']);
 s=answer(w,s,'often');
 s=w.execute('inquiry.previous',{sessionId:s.id});
 s=w.execute('inquiry.previous',{sessionId:s.id});
 assert.equal(s.phase,'select');
 s=select(w,s,['focus']);
 assert.equal(s.currentAnswer,'often');
 assert.equal(s.answeredCount,23);
});
