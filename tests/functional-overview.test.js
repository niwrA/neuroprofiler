import test from 'node:test';
import assert from 'node:assert/strict';
import {buildFunctionalOverview} from '../src/domain/functional-overview.js';
import {CORE,INQUIRY_ID,INQUIRY_VERSION,selectedItems} from '../src/domain/functional-inquiry.js';
import {createMoment} from '../src/domain/individual-dynamics.js';
import {createFacetSession} from '../src/domain/facet-measurement.js';
import {createExploration} from '../src/domain/personal-context-exploration.js';
import {RECALL_LENGTHS,RECALL_VARIANTS,RECALL_VERSION,scoreRecallTrial} from '../src/domain/sequence-recall.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-06T09:00:00.000Z',later='2026-12-06T10:00:00.000Z';
const makeInquiry=(id,contextId,recordedAt,selectedTopics=[],answers={})=>({id,contextId,instrumentId:INQUIRY_ID,version:INQUIRY_VERSION,referencePeriod:'last_four_weeks',startedAt:at,recordedAt,selectedTopics,consent:true,responses:[...CORE,...selectedItems(selectedTopics)].map(i=>({itemId:i.id,responseId:answers[i.id]||'often'}))});
function attempt(id,variant,recordedAt){return {id,instrumentId:variant.instrumentId,variantId:variant.id,version:RECALL_VERSION,startedAt:at,recordedAt,effort:'low',consent:true,administration:{renderer:'test',responseMethod:'keyboard',...(variant.modality==='auditory'?{voice:'local-en',language:'en-GB'}:{})},trials:RECALL_LENGTHS.map((length,i)=>{const sequence=Array.from({length},(_,n)=>String(n+1)),response=variant.responseOrder==='reverse'?[...sequence].reverse():[...sequence];return {practice:i===0,sequence,response,...scoreRecallTrial(sequence,response,variant.responseOrder)}})}}
test('empty functional overview exposes coverage gaps without defaults or personal conclusions',()=>{
 const d=buildFunctionalOverview({},{});assert.equal(d.topics.length,22);assert.equal(d.coverage.inquiries,0);assert.equal(d.coverage.moments,0);assert.deepEqual(d.selected.inquiry,[]);assert.ok(d.topics.every(t=>t.ordinal===0&&t.notAdministered===0));assert.ok(d.questions.every(q=>q.hypothesisStatus==='untested'&&q.usableEpisodes===0&&q.causalClaim===false));assert.equal(d.causalClaim,false);
});
test('newest inquiry in each setting retains missing, variable and unadministered responses without older fill-in',()=>{
 const state={inquiryRecords:[makeInquiry('old','self',at,['focus']),makeInquiry('new','self',later,[],{'focus.core.v1':'varies'}),makeInquiry('work','work',later,[],{'focus.core.v1':'declined'})]};
 const d=buildFunctionalOverview(state,{topicId:'focus',contextId:'all'});assert.equal(d.coverage.inquiries,3);assert.equal(d.coverage.inquirySettings,2);const self=d.selected.inquiry.find(g=>g.contextId==='self');assert.equal(self.id,'new');assert.deepEqual(self.items.map(i=>i.status),['variable','not_administered','not_administered']);assert.equal(d.topics.find(t=>t.id==='focus').missing,1);
 const work=buildFunctionalOverview(state,{topicId:'focus',contextId:'work'});assert.equal(work.selected.inquiry.length,1);assert.equal(work.selected.inquiry[0].contextId,'work');
});
test('appraisal, specific occasion and moment records remain distinct, scoped and free of private notes',()=>{
 const state={explorationRecords:[createExploration({contextId:'work',topicId:'focus',appraisal:'mixed',goal:'none',contrast:null,consent:true,id:'a',recordedAt:at})],experiences:[createFacetSession({id:'f',topicId:'focus',contextId:'work',occasionDate:'2026-12-06',recordedAt:at,consent:true,answers:{effort:'level_5'},note:'private-facet-note'})],moments:[createMoment({contextId:'work',activity:'thinking',answers:{energy:'level_2'},consent:true,recordedAt:at,note:'private-moment-note',sessionId:'m'})]};
 const d=buildFunctionalOverview(state,{topicId:'focus',contextId:'work'});assert.equal(d.selected.appraisals[0].goal,'none');assert.equal(d.selected.occasions[0].responses.find(r=>r.id.includes('.effort.')).responseLabel,'Very much effort');assert.equal(d.recentMoments[0].responses.find(r=>r.fieldId==='energy').responseLabel,'Low');assert.equal(d.recentMoments[0].responses.find(r=>r.fieldId==='effort').kind,'missing');assert.ok(!JSON.stringify(d).includes('private-facet-note'));assert.ok(!JSON.stringify(d).includes('private-moment-note'));assert.equal(buildFunctionalOverview(state,{topicId:'focus',contextId:'home'}).coverage.moments,0);
});
test('interactive task protocols retain distinct performance summaries and are never attributed to a real-life setting',()=>{
 const state={recallRecords:[attempt('a',RECALL_VARIANTS[0],at),attempt('b',RECALL_VARIANTS[2],later)]};
 const d=buildFunctionalOverview(state,{topicId:'memory',contextId:'all'});assert.equal(d.coverage.unassignedTaskAttempts,2);assert.equal(d.selected.taskProtocols.length,4);assert.equal(d.selected.taskProtocols[0].latest.summary.exactTrials,6);assert.equal(d.selected.taskProtocols[2].latest.summary.positions,24);assert.equal(d.selected.taskProtocols[1].latest,null);assert.deepEqual(buildFunctionalOverview(state,{topicId:'memory',contextId:'work'}).selected.taskProtocols,[]);assert.deepEqual(buildFunctionalOverview(state,{topicId:'focus',contextId:'all'}).selected.taskProtocols,[]);
});
test('workspace overview is scoped, discoverable and read-only; invalid filters reject',()=>{
 let n=0;const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)};
 const w=createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at});
 const query=()=>w.execute('model.overview',{topicId:'focus',contextId:'all'});
 assert.ok(w.describe().some(c=>c.id==='model.overview'&&c.kind==='query'&&c.interaction.sideEffects===false));assert.equal(query().coverage.moments,0);
 w.execute('observation.record-moment',{contextId:'self',activity:'thinking',answers:{energy:'level_3'},consent:true});
 const before=w.revision(),first=w.snapshot().activeProfile.id;assert.equal(query().coverage.moments,1);assert.equal(w.revision(),before);
 assert.throws(()=>w.execute('model.overview',{topicId:'unknown',contextId:'all'}));assert.throws(()=>w.execute('model.overview',{topicId:'focus',contextId:'unknown'}));assert.throws(()=>w.execute('model.overview',{topicId:'focus',contextId:'all',profileId:'other'}));
 w.execute('profiles.create',{name:'B'});assert.equal(query().coverage.moments,0);w.execute('profiles.switch',{id:first});assert.equal(query().coverage.moments,1);
});
test('overview candidate relationship coverage uses existing raw moment exclusions',()=>{
 const first=createMoment({contextId:'self',activity:'thinking',answers:{energy:'level_4',effort:'level_4'},consent:true,recordedAt:at,sessionId:'a'});
 const second=createMoment({contextId:'self',activity:'thinking',answers:{energy:'level_2',effort:'level_2'},consent:true,recordedAt:later,sessionId:'b'});
 const plain=buildFunctionalOverview({moments:[first,second]},{topicId:'focus',contextId:'self'});assert.equal(plain.questions.find(q=>q.id==='effort-energy').usableEpisodes,1);
 const conflicting={...first,responses:first.responses.map(r=>r.fieldId==='energy'?{...r,responseId:'level_1'}:r)};
 const conflicted=buildFunctionalOverview({moments:[first,second],rawProfile:{dynamicMoments:[first,conflicting,second]}},{topicId:'focus',contextId:'self'});assert.equal(conflicted.questions.find(q=>q.id==='effort-energy').usableEpisodes,0);
});

test('overview whitelists appraisal and recall administration fields rather than forwarding historical extensions',()=>{
 const appraisal={...createExploration({contextId:'self',topicId:'memory',appraisal:'mixed',goal:'none',contrast:null,consent:true,id:'a',recordedAt:at}),note:'private-extra-appraisal'};
 const record=attempt('b',RECALL_VARIANTS[0],at);record.administration.note='private-extra-task';
 const d=buildFunctionalOverview({explorationRecords:[appraisal],recallRecords:[record]},{topicId:'memory',contextId:'all'});
 assert.equal(d.selected.appraisals.length,1);assert.equal(d.selected.taskProtocols[0].count,1);assert.ok(!JSON.stringify(d).includes('private-extra'));
});

test('interrupted-task evidence is inspectable without a candidate relationship',()=>{
 const contrast={id:'switching-cues.v1',a:'often',b:'sometimes'};
 const makeAppraisal=(id,recordedAt,contextId='work')=>createExploration({contextId,topicId:'switching',appraisal:'mixed',goal:'understand',contrast,consent:true,id,recordedAt});
 const earlier=makeAppraisal('base','2026-12-06T09:00:00+00:00');
 const first=makeAppraisal('a',later),last=makeAppraisal('z','2026-12-06T11:00:00+01:00');
 const state={inquiryRecords:[makeInquiry('int','work',at)],explorationRecords:[earlier,first,last,makeAppraisal('home',later,'home')]};
 const d=buildFunctionalOverview(state,{topicId:'switching',contextId:'work'});
 assert.equal(d.selected.inquiry[0].items[0].responseId,'often');
 assert.deepEqual(d.selected.appraisals.map(r=>r.id),['z','a','base']);
 assert.deepEqual(d.selected.appraisals[0].relatedQuestions,[]);
 assert.deepEqual(d.selected.appraisals[0].comparison.conditions.map(c=>c.responseId),['often','sometimes']);
 assert.equal(d.selected.appraisals[0].causalClaim,false);
});
