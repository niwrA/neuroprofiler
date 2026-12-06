/** Draft research protocols. No study is registered or validated by this module. */
import { CONSTRUCT_REGISTRY,EVIDENCE_DOMAINS,INSTRUMENT_ID,INSTRUMENT_VERSION } from './validation.js';
import { questions, contextQuestionStats, contextQuestionEnds, contextResponseOptions, contextScenes } from '../data.js';
export const PROTOCOL_SCHEMA_VERSION = 1;
export const PROTOCOL_VERSION = 'measurement-research-v6';
export const PROTOCOL_STATUS = 'draft_not_preregistered';
const descriptions = Object.freeze({
  focus:'Self-reported ability to sustain attention on an activity',
  switching:'Self-reported ability to resume or redirect attention after a shift',
  memory:'Self-reported availability of information when needed',
  detail:'Self-reported tendency to notice fine-grained information',
  bigPicture:'Self-reported tendency to form a coherent overall model',
  curiosity:'Self-reported orientation toward questions and exploration',
  starting:'Self-reported ease of initiating an intended action',
  planning:'Self-reported tendency to anticipate steps and dependencies',
  persistence:'Self-reported continuation despite declining novelty',
  finishing:'Self-reported completion of intended work',
  sociability:'Self-reported experience of social engagement',
  expressing:'Self-reported availability of words during communication',
  perspective:'Self-reported consideration of other viewpoints',
  directness:'Self-reported directness of communication',
  sensitivity:'Self-reported awareness of sensory or interpersonal input',
  filtering:'Self-reported ability to select relevant input',
  change:'Self-reported ease of adapting to unexpected change',
  recovery:'Self-reported return of usable capacity after demand',
  independence:'Self-reported preference for autonomy',
  structure:'Self-reported preference for predictability and structure',
  variety:'Self-reported preference for novelty and variation',
  purpose:'Self-reported importance of meaningful goals',
});
/** Live general items are copied verbatim; this is not yet a frozen, reviewed archive. */
export const ITEM_DICTIONARY = Object.freeze(CONSTRUCT_REGISTRY.map(({id,group})=>{
  const q=questions.find(q=>q.stat===id);
  return Object.freeze({id:'exploratory.'+id+'.v1',constructId:id,group,operationalDefinition:descriptions[id],instrumentVersion:INSTRUMENT_VERSION,responseType:'ordinal_0_100_exploratory',
    itemWordingStatus:q?'live_wording_not_frozen':'missing',referencePeriod:'verify_against_live_assessment',reverseKeyed:false,normativeInterpretation:false,clinicalCutoff:null,
    questionText:q?.text??null,responseOptions:q?.options?.map(o=>({...o}))??[],limitations:'Construct descriptions are proposals, not evidence of item content validity.'});
}));
const studies=[
  {id:'S1',title:'Content coverage and relevance',domain:'content_validity',objective:'Assess construct definitions, relevance, missing facets and comprehensiveness with intended users and domain experts.',design:'Structured concept mapping, independent relevance ratings and documented revisions.',population:'Intended users including neurodivergent lived experience and independent content experts.',
    inputs:['Versioned full item wording','Operational construct definitions','Recruitment and inclusion criteria','Independent ratings and interview notes'],
    plannedAnalysis:['Summarise relevance and missing facets by item and group','Document conflicting interpretations and revisions'],
    decisionRule:'Predefine relevance threshold and disagreement resolution before ratings.',
    exclusions:['Expert agreement is not test–retest reliability','Lived-experience review does not establish clinical validity']},
  {id:'S2',title:'Response-process interviews',domain:'response_process',objective:'Determine how participants interpret wording, recall periods and response categories.',design:'Think-aloud and cognitive interviews in iterative rounds, versioned revisions and a separate confirmation round.',population:'Diverse intended users across communication needs and contexts.',
    inputs:['Exact wording and presentation order','Interview guide','Audio/transcript consent','Coding framework'],
    plannedAnalysis:['Code comprehension, retrieval, judgement and response mapping','Compare interpretations without treating variation as deficit'],
    decisionRule:'Predefine misunderstanding criteria and revision/stop rules.',
    exclusions:['Interview agreement is not psychometric validity','Do not pool materially revised item versions']},
  {id:'S3',title:'Comparable-condition test–retest',domain:'reliability',objective:'Estimate temporal repeatability and within-person measurement error under comparable conditions.',design:'Prospective repeated assessment at prespecified intervals; collect context and state at both occasions.',population:'Consenting intended users; recruitment and feasibility sample documented before analysis.',
    inputs:['Version-matched item responses','Participant pseudonyms','Measurement timestamps','Context and state','Missingness'],
    plannedAnalysis:['Preselect ordinal-appropriate agreement and reliability estimands','Report uncertainty and within-person change distributions','Sensitivity analysis excluding changed conditions'],
    decisionRule:'Predefine interval, stability criteria, precision target and reliability threshold.',
    exclusions:['Correlation is not agreement','Do not estimate instrument reliability from one person or one occasion']},
  {id:'S4',title:'Context sensitivity and measurement invariance',domain:'measurement_invariance',objective:'Separate within-person context differences from possible changes in item meaning and response use.',design:'Repeated assessments across prospectively defined contexts; multiple occasions per context when feasible.',population:'Consenting participants with at least two settings; account for within-person clustering.',
    inputs:['Explicit context IDs','Participant IDs','Item/instrument versions','Recorded conditions','Repeated responses'],
    plannedAnalysis:['Specify hierarchical or repeated-measures analysis before data access','Inspect item functioning by setting and subgroup','Quantify missingness and order effects'],
    decisionRule:'Predefine context contrasts and minimum coverage; do not infer brain traits.',
    exclusions:['Context effects are not biological mechanisms','Do not declare invariance without adequate power']},
  {id:'S5',title:'External relations and consequences',domain:'external_relations',objective:'Test preregistered convergent and discriminant relationships with suitable independent measures and monitor interpretive harms.',design:'Prospective validation and separate usability/consequence monitoring.',population:'Intended-use population with accessibility and selection-bias documentation.',
    inputs:['Independent measures and usage permissions','Primary hypotheses','Risk/accessibility protocol','De-identified analysis dataset'],
    plannedAnalysis:['Specify direction, effect estimand and uncertainty intervals','Adjust multiplicity where relevant','Report harms, misinterpretations and subgroup differences'],
    decisionRule:'Fix construct-to-criterion mapping, smallest meaningful effect and error control before collection.',
    exclusions:['Neuroprofiler-derived outcomes are not independent criteria','Do not use exploratory findings for diagnosis or selection']},
];
export const STUDY_PROTOCOLS = Object.freeze(studies.map(s=>Object.freeze({...s,status:PROTOCOL_STATUS,inputs:Object.freeze(s.inputs),plannedAnalysis:Object.freeze(s.plannedAnalysis),exclusions:Object.freeze(s.exclusions)})));
export function verifyItemDictionary(items=ITEM_DICTIONARY) {
  if(!Array.isArray(items))throw new TypeError('Item dictionary must be an array');
  const ids=CONSTRUCT_REGISTRY.map(c=>c.id),observed=items.map(item=>item?.constructId);
  const missing=ids.filter(id=>!observed.includes(id)),unknown=observed.filter(id=>!ids.includes(id)),duplicates=observed.filter((id,i)=>observed.indexOf(id)!==i);
  const incompleteWording=items.filter(item=>!item||typeof item.questionText!=='string'||!item.questionText.trim()||!item.responseOptions?.length).map(item=>item?.constructId||'unknown');
  return {expected:ids.length,recorded:items.length,missing,unknown,duplicates,incompleteWording,wordingAvailable:!missing.length&&!unknown.length&&!duplicates.length&&!incompleteWording.length,readyForContentStudy:false};
}
export function protocolReadiness({studyId,evidence=[],approvals={},analysisPlan=null}={}) {
  if(!STUDY_PROTOCOLS.some(s=>s.id===studyId))throw new RangeError('Unknown protocol study');
  const required=['exactItemWordingArchived','populationDefined','consentReviewed','dataManagementApproved','analysisPlanFrozen'];
  const checks=Object.fromEntries(required.map(key=>[key,approvals[key]===true]));
  checks.analysisPlanHasVersion=Boolean(analysisPlan&&typeof analysisPlan.version==='string'&&analysisPlan.version.trim());
  checks.evidenceIsDocumented=Array.isArray(evidence);
  if(studyId==='S1'||studyId==='S2')checks.itemWordingAvailable=verifyItemDictionary().wordingAvailable;
  const missing=Object.entries(checks).filter(([,v])=>!v).map(([k])=>k);
  return {studyId,protocolStatus:PROTOCOL_STATUS,checks,missing,readyToSeekReview:missing.length===0,registrationStatus:'not_registered',validationStatus:'not_evaluated',note:'Administrative checks only; no preregistration, ethics approval or scientific support inferred.'};
}
export function createProtocolDraft({generatedAt=new Date().toISOString()}={}) {
  if(typeof generatedAt!=='string'||!Number.isFinite(Date.parse(generatedAt)))throw new TypeError('Invalid generatedAt');
  return {schemaVersion:PROTOCOL_SCHEMA_VERSION,version:PROTOCOL_VERSION,status:PROTOCOL_STATUS,generatedAt,instrument:{id:INSTRUMENT_ID,version:INSTRUMENT_VERSION},intendedUse:'Exploratory personal self-reflection, not clinical or occupational selection',
    items:ITEM_DICTIONARY.map(item=>({...item})),contextItems:{statIds:contextQuestionStats,questionEnds:contextQuestionEnds,scenes:contextScenes,responseOptions:contextResponseOptions,wordingStatus:'live_templates_not_frozen'},
    studies:STUDY_PROTOCOLS.map(s=>({...s,inputs:[...s.inputs],plannedAnalysis:[...s.plannedAnalysis],exclusions:[...s.exclusions]})),
    unaddressedDomains:EVIDENCE_DOMAINS.filter(domain=>!STUDY_PROTOCOLS.some(s=>s.domain===domain)),
    registration:{registry:null,registrationId:null,registeredAt:null},
    governance:['Obtain appropriate ethics/privacy review before recruitment','Separately consent participants for collection and secondary use','Archive exact items, instrument and analysis versions','Pre-register hypotheses, exclusions and analysis externally before data collection','Determine sample sizes via precision or power analysis','Avoid diagnostic, neural, normative or causal claims'],
    warning:'DRAFT planning document; no preregistration, study execution or validation has occurred.'};
}
