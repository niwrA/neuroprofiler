/** V7: preliminary design critique, not expert or participant content-validity evidence. */
import * as archived from '../../research/instruments/v0.1.0/data.js';
import * as live from '../data.js';
import { ITEM_DICTIONARY } from './research-protocol.js';

export const ITEM_REVIEW_VERSION = 'item-content-review-v7';
export const SOURCE_SNAPSHOT = Object.freeze({
  instrumentVersion:'0.1.0',
  commit:'d0298d7cbca109cac0829979249041c324576560',
  dataBlob:'1887875718b43904a2dbb0e5f11f017adfc4a782',
  archivedPath:'research/instruments/v0.1.0/data.js',
  administrationSource:'src/App.vue',
  status:'archived_source_not_reviewed_or_validated',
  generalInstruction:'Choose the scenario that has been most familiar during the last six months. If two fit, choose the one that happens without special effort or support.',
  contextInstruction:'Choose what is most typical during the last six months—not what you can do on your best day.',
});
export const REVIEW_METHOD = Object.freeze({
  status:'preliminary_design_review',
  dimensions:['relevance','comprehensiveness','comprehensibility','response_options','recall_period'],
  sources:[
    { title:'Terwee et al. (2018). COSMIN methodology for evaluating the content validity of patient-reported outcome measures: a Delphi study.', url:'https://doi.org/10.1007/s11136-018-1829-0', role:'Adapted content-review principles; Neuroprofiler is not a clinical PROM.' },
    { title:'Content validity: judging the relevance, comprehensiveness, and comprehensibility of an outcome measurement instrument – a COSMIN perspective (2025).', url:'https://pubmed.ncbi.nlm.nih.gov/40562250/', role:'Relevance, coverage and comprehensibility, with qualitative user evaluation.' },
    { title:'National Academies (2015). Overview of Psychological Testing.', url:'https://www.ncbi.nlm.nih.gov/books/NBK305233/', role:'Validity evidence concerns intended interpretations and uses, including response processes.' },
  ],
  commonLimitations:[
    'One scenario per general construct is unlikely to represent all relevant facets; breadth must be investigated, not assumed.',
    'Four ordered scenario anchors are assigned different numeric codes. Equal intervals, comparable cross-construct units and clinical thresholds are not established.',
    'A six-month recall period and the preference for unsupported behaviour may obscure context, fluctuating states and effective accommodations.',
    'The present response format does not distinguish an inapplicable scenario, uncertainty and a genuine low rating.',
    'Scenario choices sometimes mix experienced capability, preference, effort, cost and outcome. These are not interchangeable.',
    'No independent experts, intended users or cognitive-interview participants have evaluated this review. No psychometric conclusions follow.',
  ],
});
// Each entry describes a design concern, an alternative interpretation and a concrete interview/prototype direction.
// Priorities are qualitative engineering priorities, not severity, evidence ratings or judgments of a person.
const notes = {
  focus:['separate_facets','Attention depth on an intrinsically interesting task.','Absorption, duration, time awareness and neglect of bodily cues vary independently. Interest is built into the scenario.','Separate ability to maintain attention, absorption and ability to disengage; vary task interest.','Can you focus for hours while still noticing hunger or deciding to stop?'],
  switching:['refine_scope','Resuming an interrupted train of thought.','This is task resumption, not broad cognitive flexibility or switching between rules. Notes and preparation can reduce cost.','Separate reorientation time from recall of the previous task; record interruption type and support.','Does the answer change if you switch tasks by choice rather than being interrupted?'],
  memory:['separate_facets','Remembering and using multi-step verbal instructions.','Verbal comprehension, prior knowledge, encoding, working memory and external aids may all affect the answer.','Separate perceived retention from manipulation of information; test alternative presentation formats.','Would a written or visual explanation change your answer?'],
  detail:['refine_scope','Noticing small irregularities during review.','Noticing, deliberately checking, judging relevance and deciding to act are distinct. Familiarity and expertise matter.','Separate spontaneous noticing from checking behaviour; include non-work examples.','Do you notice small differences even when they are not important to you?'],
  bigPicture:['refine_scope','Forming an organizing model in an unfamiliar subject.','Model formation speed does not establish accuracy. Prior knowledge and tolerance for provisional assumptions influence choices.','Distinguish speed of forming a model, later accuracy and preference for starting with components.','Do your initial models often need revision once more details appear?'],
  curiosity:['separate_facets','Investigating an interesting side question.','The anchors mix epistemic curiosity, available time, prioritization and difficulty returning to the original task.','Ask separately about desire to understand and decision to pursue a question when other goals compete.','If you postpone a question despite strong interest, which answer would you choose?'],
  starting:['separate_facets','Turning an intention into action on a low-interest task.','Delay can arise from uncertainty, competing commitments, fatigue, physical access, motivation or initiation difficulty.','Distinguish intention-to-action delay from interest, task clarity and supports.','What changes if the task is clear and important but you are exhausted?'],
  planning:['refine_scope','Planning preference in a complex project with a flexible deadline.','Amount of advance planning is not planning quality or executive ability. Project risk and experience change what is appropriate.','Measure preferred planning style separately from ability to anticipate dependencies.','Could you plan extensively if needed while preferring to discover the route as you go?'],
  persistence:['separate_facets','Continuing when a meaningful task becomes repetitive.','Continuing unchanged, adapting strategy and stopping sensibly are different responses. Feedback and resources influence effort.','Separate persistence toward a goal from persistence with a method and perceived effort.','If you change methods but still pursue the same goal, which option fits?'],
  finishing:['separate_facets','Closing the final administrative part of a project.','Completion, enjoyment of closure, deadline dependence and competing demands are mixed. Not all tasks require the same kind of ending.','Separate actual completion, effort to finish, satisfaction from closure and external support.','Can you finish reliably even when the last part feels unrewarding?'],
  sociability:['separate_facets','Choosing an optional social evening and experiencing its energy cost.','Desire for company, preferred format, accessibility, social anxiety and post-social energy are not one continuum.','Separate desire for contact, preferred group size and energy change after contact.','Can you enjoy company while needing solitude afterwards?'],
  expressing:['separate_facets','Putting an internal experience into words with a trusted person.','Awareness of experience, language formulation, communication channel and preference for privacy may differ.','Separate recognizing feelings/thoughts, communicating them and choosing when or how to share.','Would writing instead of speaking change which option you choose?'],
  perspective:['refine_scope','Generating plausible interpretations of another person’s reaction.','Generating multiple explanations is not the same as accurately understanding someone, caring about them or agreeing.','Ask about spontaneous perspective generation; assess accuracy only with independent evidence if appropriate.','How do you distinguish a plausible explanation from one that the other person confirms?'],
  directness:['separate_facets','Preference for receiving explicit rather than implied feedback.','The item does not directly measure the respondent’s own direct communication or ability to understand hints.','Distinguish preferred incoming communication, outgoing style and ability to interpret indirect messages.','Do you prefer others to be explicit while choosing to communicate indirectly yourself?'],
  sensitivity:['separate_facets','Awareness of environmental input during a café conversation.','Detection, salience, unpleasantness, social cues and sensory overload are distinct. Different senses can behave differently.','Separate modalities and awareness from discomfort or functional interference; include a quiet scenario.','Can the sounds be vivid and pleasant at the same time?'],
  filtering:['refine_scope','Keeping nearby speech from competing with difficult reading.','Reading difficulty, hearing, noise characteristics, interest and accommodations influence the response.','Separate interference from perceived effort and support; vary task and competing input.','Do you experience a different effect from music, speech or visual movement?'],
  change:['separate_facets','Adjusting to an unexpected replacement plan.','Emotional response, preference for novelty, understanding the new plan and practical adaptation may differ.','Separate transition effort, time to adjust and preference for predictability.','Can you adapt immediately while still feeling unsettled?'],
  recovery:['separate_facets','Reported return of usable capacity after intense activity.','Thinking, social activity and sensory stimulation impose different demands. Duration, baseline and kind of rest are unspecified.','Separate type of demand, perceived capacity, recovery time and recovery conditions.','Does recovery after social interaction differ from recovery after solitary thinking?'],
  independence:['refine_scope','Preference for autonomy over task method.','Preference for control is not independence as a general ability. Trust, competence, risk and task familiarity affect desired guidance.','Keep as a preference; ask about desired decision rights in different settings.','Would you welcome detailed guidance for a new task while preferring autonomy on familiar work?'],
  structure:['separate_facets','Preference for clear roles and expectations in an evolving project.','Clarity of roles, rules, deadlines and predictability are different forms of structure. Preference is not inability to work with ambiguity.','Distinguish preferred structure from perceived effort under uncertainty and from planning style.','Can you enjoy uncertain goals while wanting clear ownership?'],
  variety:['refine_scope','Preferred balance of novelty and continuity over a month.','Preference for new topics, task switching and number of concurrent projects can differ. The scenario assumes a sustainable workload.','Separate novelty preference, desired switching frequency and concurrent commitments.','Would you prefer many novel sequential tasks but only one active project at a time?'],
  purpose:['separate_facets','Importance of understanding a task’s wider value.','Personal values, task interest, craft, pay, responsibility and perceived social benefit may motivate independently.','Separate value alignment from interest, incentives and actual persistence.','Can you do a routine task diligently without finding its wider purpose personally meaningful?'],
};
export const ITEM_REVIEWS = Object.freeze(ITEM_DICTIONARY.map(item=>{
  const [priority,scope,concern,suggestion,probe]=notes[item.constructId] || [];
  if(!priority) throw Error('Missing design review: '+item.constructId);
  const original=archived.questions.find(q=>q.stat===item.constructId);
  if(!original) throw Error('Missing archived item: '+item.constructId);
  return Object.freeze({
    constructId:item.constructId, itemId:item.id, instrumentVersion:SOURCE_SNAPSHOT.instrumentVersion,
    status:REVIEW_METHOD.status, priority, observedScope:scope, designConcern:concern, proposedInvestigation:suggestion, interviewProbe:probe,
    originalQuestion:original.text, originalOptions:Object.freeze(original.options.map(o=>Object.freeze({...o}))),
    assessment:{relevance:'not_evaluated',comprehensiveness:'not_evaluated',comprehensibility:'not_evaluated'},
  });
}));
const frozenFields=['questions','contextQuestionStats','contextQuestionEnds','contextResponseOptions','contextScenes','contextIntakeFields','stats'];
export function compareInstrumentSource(current=live) {
  const changedFields=frozenFields.filter(key=>JSON.stringify(current[key])!==JSON.stringify(archived[key]));
  return {matchesArchivedDefinitions:changedFields.length===0,changedFields,archive:SOURCE_SNAPSHOT,status:changedFields.length?'changed_review_required':'source_definitions_match',validity:'not_evaluated',
    limitation:'Comparison covers data definitions only; rendered instructions, scenario generation, presentation and scoring must also be archived and reviewed before participant research.'};
}
export function reviewSummary(reviews=ITEM_REVIEWS) {
  const ids=reviews.map(r=>r.constructId);
  return {count:reviews.length,distinctConstructs:new Set(ids).size,separateFacets:reviews.filter(r=>r.priority==='separate_facets').length,refineScope:reviews.filter(r=>r.priority==='refine_scope').length,
    formalContentValidityStudies:0,validation:'not_evaluated'};
}
export function createItemReviewReport({generatedAt=new Date().toISOString()}={}) {
  if(typeof generatedAt!=='string'||!Number.isFinite(Date.parse(generatedAt)))throw TypeError('Invalid report timestamp');
  return {version:ITEM_REVIEW_VERSION,generatedAt,status:REVIEW_METHOD.status,source:SOURCE_SNAPSHOT,sourceComparison:compareInstrumentSource(),method:REVIEW_METHOD,summary:reviewSummary(),items:ITEM_REVIEWS,
    proposedStudySteps:['Review intended population and purpose with users and researchers.','Elicit relevant facets before revising wording.','Use cognitive interviews to probe interpretation, retrieval, judgement and mapping to response anchors.','Record separate user and expert feedback, including divergent views.','Freeze a revised candidate instrument and its administration and scoring versions before reliability or validation studies.'],
    prohibitedClaims:['No independent content validation performed.','Do not treat review priorities as clinical judgments.','Do not map ratings to diagnostic cut-offs, brain mechanisms or normative percentiles.']};
}
