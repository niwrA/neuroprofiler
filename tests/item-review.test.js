import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import * as live from '../src/data.js';
import { SOURCE_SNAPSHOT, ITEM_REVIEWS, REVIEW_METHOD, compareInstrumentSource, reviewSummary, createItemReviewReport } from '../src/domain/item-review.js';
import { evidenceOverview } from '../src/domain/validation.js';
test('archived source is byte-identical to the pinned original Git blob',()=>{
  const bytes=readFileSync(new URL('../research/instruments/v0.1.0/data.js',import.meta.url));
  const blob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  assert.equal(blob,SOURCE_SNAPSHOT.dataBlob);
});
test('all 22 current general constructs receive exactly one design critique',()=>{
  assert.equal(ITEM_REVIEWS.length,22);
  assert.deepEqual(new Set(ITEM_REVIEWS.map(r=>r.constructId)),new Set(live.stats.map(s=>s.id)));
  for(const item of ITEM_REVIEWS){
    assert.ok(item.designConcern&&item.proposedInvestigation&&item.interviewProbe);
    assert.ok(['separate_facets','refine_scope'].includes(item.priority));
    assert.deepEqual(Object.values(item.assessment),['not_evaluated','not_evaluated','not_evaluated']);
    assert.equal(item.originalOptions.length,4);
  }
});
test('live definitions currently match the frozen source archive',()=>{
  assert.equal(compareInstrumentSource().matchesArchivedDefinitions,true,'Instrument changed: create a deliberate new source version and review before updating this test');
});
test('a changed question or contextual response option is identified',()=>{
  const questions=structuredClone(live.questions);questions[0].text='Revised question';
  const contextResponseOptions=structuredClone(live.contextResponseOptions);contextResponseOptions.focus[0].label='Revised anchor';
  const result=compareInstrumentSource({...live,questions,contextResponseOptions});
  assert.equal(result.matchesArchivedDefinitions,false);
  assert.deepEqual(new Set(result.changedFields),new Set(['questions','contextResponseOptions']));
});
test('design concerns and suggestions do not alter original question text or numeric codes',()=>{
  for(const item of ITEM_REVIEWS){
    const original=live.questions.find(q=>q.stat===item.constructId);
    assert.equal(item.originalQuestion,original.text);
    assert.deepEqual(item.originalOptions,original.options);
  }
});
test('preliminary review never upgrades validity evidence',()=>{
  const summary=reviewSummary();assert.equal(summary.separateFacets+summary.refineScope,22);
  assert.equal(summary.formalContentValidityStudies,0);assert.equal(summary.validation,'not_evaluated');
  assert.equal(evidenceOverview().counts.not_evaluated,7);
});
test('review reports contain no participant data or purported expert assessments',()=>{
  const report=createItemReviewReport({generatedAt:'2026-12-06T09:00:00Z'});
  assert.equal(report.status,'preliminary_design_review');assert.equal(report.items.length,22);
  assert.equal(report.source.status,'archived_source_not_reviewed_or_validated');
  assert.doesNotMatch(JSON.stringify(report),/profileId|researchSessions|assessmentAnswers|participantId/);
  assert.ok(REVIEW_METHOD.sources.length>=2);
  assert.throws(()=>createItemReviewReport({generatedAt:'bad'}),/timestamp/);
});

test('changes to other archived definitions and newly added exports are identified',()=>{
  const contexts=structuredClone(live.contexts);contexts[0].label='Revised label';
  const contextOffsets={...live.contextOffsets,added:{focus:3}};
  const result=compareInstrumentSource({...live,contexts,contextOffsets,newDefinition:[]});
  assert.equal(result.matchesArchivedDefinitions,false);
  assert.deepEqual(new Set(result.changedFields),new Set(['contexts','contextOffsets','newDefinition']));
  assert.equal(createItemReviewReport().items.length,22);
});
