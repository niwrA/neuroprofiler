import test from 'node:test';
import assert from 'node:assert/strict';
import {competingExplanationDefinition,inspectCompetingExplanations} from '../src/domain/competing-explanations.js';
import {CANDIDATE_RELATIONS,evaluateRelation,evaluateTemporalContrast} from '../src/domain/functional-model.js';
import {createMoment} from '../src/domain/individual-dynamics.js';
import {createLocalWorkspace} from '../src/adapters/local-workspace.js';
import {createLocalProfileRepository} from '../src/adapters/local-profile-repository.js';
const at='2026-12-06T09:00:00.000Z';
const moment=(id,minutes,answers,contextId='self')=>createMoment({sessionId:id,recordedAt:new Date(Date.parse(at)+minutes*60000).toISOString(),contextId,activity:'thinking',answers,consent:true,note:'private note'});
function sample(){return [
 moment('a',0,{effort:'level_4',energy:'level_2',fatigue:'level_4'}),
 moment('b',30,{effort:'level_5',energy:'level_1',fatigue:'level_4'}),
 moment('c',240,{effort:'level_1',energy:'level_2',fatigue:'level_4'}),
 moment('d',270,{effort:'level_2',energy:'level_3',fatigue:'level_4'}),
 moment('e',480,{effort:'level_4',energy:'level_2'}),
 moment('f',510,{effort:'level_2',energy:'level_1'}),
 moment('g',720,{effort:'level_4',energy:'level_4',fatigue:'level_1'},'work'),
 moment('h',750,{effort:'level_2',energy:'level_3',fatigue:'level_1'},'work')
]}
const inspect=(rows,contextId='all',relationId='effort-energy')=>inspectCompetingExplanations(rows,{relationId,contextId});
test('all four relations have four untested versioned conceptual alternatives and valid edges',()=>{
 const d=competingExplanationDefinition();
 assert.equal(d.relations.length,4);assert.equal(d.status,'conceptual_not_fitted');
 for(const r of d.relations){assert.deepEqual(r.alternatives.map(a=>a.id),['forward','reverse','context','null']);for(const a of r.alternatives){assert.equal(a.status,'untested');const ids=new Set(a.graph.nodes.map(n=>n.id));assert.ok(a.graph.edges.every(e=>ids.has(e.from)&&ids.has(e.to)&&e.status==='proposed_not_established'));}assert.equal(r.alternatives[3].graph.edges.length,0);}
});
test('empty logs never imply an absent relationship or rank an alternative',()=>{
 for(const r of CANDIDATE_RELATIONS){const d=inspect([], 'all',r.id);assert.equal(d.status,'exploratory_descriptive_only');assert.equal(d.causalClaim,false);assert.deepEqual(d.coverage,{forward:0,reverse:0,shared:0,conditioned:0,missingModerator:0});assert.ok(d.alternatives.every(a=>a.status==='untested'));assert.equal(d.alternatives[3].observations,null);}
});
test('forward counts preserve existing evaluation exactly; reverse uses swapped fields and distinct eligibility',()=>{
 const rows=sample(),d=inspect(rows,'self'),forward=evaluateRelation(rows,{relationId:'effort-energy',contextId:'self'});
 assert.deepEqual(d.alternatives[0].observations.comparisons,forward.comparisons);
 assert.equal(d.coverage.forward,3);assert.equal(d.coverage.reverse,3);assert.equal(d.coverage.shared,3);
 const reverse=d.alternatives[1].observations;
 assert.equal(reverse.expectedDirection,'lower');assert.ok(reverse.comparisons.every(g=>g.baselineOutcome.startsWith('level_')));
 const group=reverse.comparisons.find(g=>g.baselineOutcome==='level_4');assert.equal(group.low.higher,1);assert.equal(group.low.lower,1);assert.equal(group.high.total,0);
 assert.equal(inspect(rows,'work').coverage.forward,1);assert.equal(inspect(rows,'home').coverage.forward,0);
});
test('additional field stratifies exactly, omits missing responses and retains raw pair eligibility',()=>{
 const d=inspect(sample(),'self'),conditioned=d.alternatives[2].observations;
 assert.equal(d.coverage.conditioned,2);assert.equal(d.coverage.missingModerator,1);assert.equal(conditioned.excluded.missingModerator,1);assert.equal(conditioned.comparisons.length,1);
 const g=conditioned.comparisons[0];assert.equal(g.moderatorField,'fatigue');assert.equal(g.moderatorResponseId,'level_4');assert.equal(g.high.lower,1);assert.equal(g.low.higher,1);assert.equal(g.displayable,false);
 assert.equal(conditioned.hypothesisStatus,'untested');assert.equal(conditioned.causalClaim,false);
});
test('middle categories may yield different directional eligibility; no cross-direction effect comparison',()=>{
 const rows=[moment('a',0,{effort:'level_4',energy:'level_3',fatigue:'level_2'}),moment('b',30,{effort:'level_2',energy:'level_2'})];
 const d=inspect(rows);assert.deepEqual(d.coverage,{forward:1,reverse:0,shared:0,conditioned:1,missingModerator:0});
 assert.equal(d.alternatives[1].observations.excluded.middleExposure,1);
});
test('the full-log pairing and conflicts are retained, and new definitions reject invalid fields',()=>{
 const rows=sample();const bad={...rows[0],responses:rows[0].responses.map(r=>r.fieldId==='energy'?{...r,responseId:'level_5'}:r)};
 const d=inspect([rows[0],bad,...rows.slice(1)],'self');assert.equal(d.quality.conflictingIds,1);assert.equal(d.coverage.forward,2);
 assert.throws(()=>inspect([], 'unknown'));assert.throws(()=>inspect([], 'all','unknown'));
 assert.throws(()=>evaluateTemporalContrast([],{relation:CANDIDATE_RELATIONS[0],moderatorField:'energy'}));
 assert.throws(()=>evaluateTemporalContrast([],{relation:{exposure:'bad',outcome:'energy',expected:'lower'}}));
});
test('headless capability is read-only and scope-bound; definition and report omit private notes',()=>{
 const bytes=new Map(),storage={getItem:k=>bytes.get(k)??null,setItem:(k,v)=>bytes.set(k,v),removeItem:k=>bytes.delete(k)};let n=0;
 const w=createLocalWorkspace({repository:createLocalProfileRepository(storage),initialName:'A',newProfileId:()=> 'p'+(++n),clock:()=>at});
 const args={relationId:'effort-energy',contextId:'self'};assert.ok(w.describe().some(c=>c.id==='model.explanations'&&c.kind==='query'&&!c.interaction.sideEffects));
 w.execute('observation.record-moment',{contextId:'self',activity:'thinking',answers:{energy:'level_2'},consent:true,note:'private note'});
 const revision=w.revision(),first=w.snapshot().activeProfile.id,d=w.execute('model.explanations',args);
 assert.equal(d.quality.validUniqueRecords,1);assert.equal(w.revision(),revision);assert.ok(!JSON.stringify(d).includes('private note'));
 const definition=w.execute('export.definition',{definitionId:'explanations'});assert.deepEqual(definition,competingExplanationDefinition());assert.ok(!JSON.stringify(definition).includes('private note'));
 assert.throws(()=>w.execute('model.explanations',{...args,profileId:'other'}));
 w.execute('profiles.create',{name:'B'});assert.equal(w.execute('model.explanations',args).quality.validUniqueRecords,0);w.execute('profiles.switch',{id:first});assert.equal(w.execute('model.explanations',args).quality.validUniqueRecords,1);
});
