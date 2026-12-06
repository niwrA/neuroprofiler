/** Exploratory independent reports; no score, diagnosis, or latent trait inference. */
export const INQUIRY_VERSION='functional-inquiry.1';
export const INQUIRY_ID='functional-self-description';
export const MAX_TOPICS=4;
const specs=[
  [
    "focus",
    "Attention",
    "behavior",
    "I stayed with an activity for as long as I intended.",
    "interest and disengagement",
    "I stayed with an activity when it interested me little.",
    "I could disengage from an absorbing activity when I wanted to."
  ],
  [
    "switching",
    "Resuming an interrupted task",
    "behavior",
    "After an interruption, I resumed the original activity without reconstructing the thread.",
    "reorientation and support",
    "I resumed an interrupted activity without using notes or cues.",
    "I resumed an interrupted activity when notes or cues were available."
  ],
  [
    "memory",
    "Remembering instructions",
    "perceived_capacity",
    "I felt able to keep the information needed for a multi-step task in mind.",
    "retention and manipulation",
    "I felt able to retain information in the order it was presented.",
    "I felt able to rearrange that information mentally while using it."
  ],
  [
    "detail",
    "Noticing detail",
    "behavior",
    "I noticed small differences without deliberately searching for them.",
    "noticing and checking",
    "I noticed details that were relevant to my immediate goal.",
    "I noticed details that were not relevant to my immediate goal."
  ],
  [
    "bigPicture",
    "Building an overview",
    "behavior",
    "I formed an initial overview before working out individual details.",
    "initial model and revision",
    "I formed a provisional overview when the subject was unfamiliar.",
    "I revised an initial overview when new details contradicted it."
  ],
  [
    "curiosity",
    "Interest in understanding",
    "preference",
    "I wanted to understand something beyond what was necessary for the task.",
    "interest and prioritization",
    "I wanted to investigate a side question even when I could not do so immediately.",
    "I returned to a planned activity after investigating an interesting side question."
  ],
  [
    "starting",
    "Task initiation",
    "behavior",
    "After deciding to begin an activity, I took the first concrete action when I intended to.",
    "interest and initiation",
    "I began at the intended time when the activity was personally interesting.",
    "I began at the intended time when the activity was not personally interesting."
  ],
  [
    "planning",
    "Planning preference",
    "preference",
    "I preferred to work out a route before beginning an activity.",
    "planning preference and perceived capacity",
    "I preferred to plan ahead when the next steps were uncertain.",
    "I felt able to identify dependencies when planning was necessary."
  ],
  [
    "persistence",
    "Continuing toward a goal",
    "behavior",
    "I continued pursuing a goal that still mattered when progress was slow.",
    "method and effort",
    "I changed my method when progress was slow while continuing toward the same goal.",
    "Continuing toward a goal when progress was slow required substantial mental effort."
  ],
  [
    "finishing",
    "Closing tasks",
    "behavior",
    "I completed the remaining steps of an activity that was nearly finished.",
    "completion and reward",
    "I completed the remaining steps when they were uninteresting.",
    "Completing the remaining steps felt rewarding."
  ],
  [
    "sociability",
    "Enjoyment of company",
    "preference",
    "I enjoyed spending time with people I chose to be with.",
    "enjoyment and after-effect",
    "I had less usable energy after spending time with people I enjoyed being with.",
    "I wanted solitude after spending time with people I enjoyed being with."
  ],
  [
    "expressing",
    "Communicating an experience",
    "perceived_capacity",
    "I felt able to communicate an experience when I wanted to.",
    "spoken and written expression",
    "I felt able to communicate an experience when speaking.",
    "I felt able to communicate an experience in writing."
  ],
  [
    "perspective",
    "Considering another viewpoint",
    "behavior",
    "I considered a possible explanation for another person's reaction beyond my initial interpretation.",
    "generation and verification",
    "I considered more than one possible explanation for another person's reaction.",
    "I checked whether my interpretation matched what the other person meant."
  ],
  [
    "directness",
    "Receiving explicit communication",
    "preference",
    "I preferred people to state what they meant explicitly.",
    "receiving and expressing",
    "I felt able to understand indirect messages when people used them.",
    "I chose to communicate my own meaning explicitly."
  ],
  [
    "sensitivity",
    "Sensory awareness",
    "behavior",
    "I noticed surrounding sensory input that was not relevant to what I was doing.",
    "awareness and cost",
    "I found surrounding sensory input pleasant.",
    "Surrounding sensory input interfered with what I intended to do."
  ],
  [
    "filtering",
    "Interference from background input",
    "behavior",
    "Background input interrupted the activity I intended to focus on.",
    "auditory interference and support",
    "Background speech interfered with my intended activity.",
    "Reducing background input helped me continue my intended activity."
  ],
  [
    "change",
    "Adjusting to changed plans",
    "behavior",
    "I adjusted my actions when an expected plan changed.",
    "adjustment and experienced cost",
    "I felt unsettled after a plan changed even when I could adjust my actions.",
    "Adjusting my actions to a changed plan required substantial mental effort."
  ],
  [
    "recovery",
    "Return of usable energy",
    "consequence",
    "After a demanding activity, a break was followed by a return of usable energy.",
    "different demand types",
    "After demanding solitary thinking, a break was followed by a return of usable energy.",
    "After demanding social interaction, a break was followed by a return of usable energy."
  ],
  [
    "independence",
    "Choice of method",
    "preference",
    "I preferred to choose my own method for an activity.",
    "familiarity and guidance",
    "I preferred guidance when an activity was unfamiliar.",
    "I preferred to choose my own method when an activity was familiar."
  ],
  [
    "structure",
    "Clarity preference",
    "preference",
    "I preferred clear expectations before starting an activity.",
    "preference and uncertainty cost",
    "Unclear expectations required substantial mental effort.",
    "I felt able to proceed when expectations were not yet clear."
  ],
  [
    "variety",
    "Preference for novelty",
    "preference",
    "I wanted a change of activity or subject.",
    "novelty and concurrent commitments",
    "I wanted to explore new activities one at a time.",
    "I wanted several activities to remain active at the same time."
  ],
  [
    "purpose",
    "Personal meaning",
    "preference",
    "I wanted an activity to connect with something I valued.",
    "meaning and persistence",
    "I continued an activity when it felt personally meaningful.",
    "I continued a useful activity when its wider meaning was unclear."
  ]
];
const kinds=[["behavior","perceived_capacity"],["behavior","behavior"],["perceived_capacity","perceived_capacity"],["behavior","behavior"],["behavior","behavior"],["preference","behavior"],["behavior","behavior"],["preference","perceived_capacity"],["behavior","effort"],["behavior","preference"],["consequence","preference"],["perceived_capacity","perceived_capacity"],["behavior","behavior"],["perceived_capacity","behavior"],["preference","consequence"],["consequence","condition"],["experience","effort"],["consequence","consequence"],["preference","preference"],["effort","perceived_capacity"],["preference","preference"],["behavior","behavior"]];
export const RESPONSES=Object.freeze([
 {value:'never',label:'Never or almost never',kind:'ordinal'},
 {value:'sometimes',label:'Sometimes',kind:'ordinal'},
 {value:'often',label:'Often',kind:'ordinal'},
 {value:'almost_always',label:'Always or almost always',kind:'ordinal'},
 {value:'varies',label:'Too variable for one answer',kind:'variable'},
 {value:'uncertain',label:'Not sure / cannot recall',kind:'missing'},
 {value:'not_applicable',label:'No relevant opportunity',kind:'missing'},
 {value:'declined',label:'Prefer not to answer',kind:'missing'},
].map(Object.freeze));
const item=(topic,id,facet,text)=>Object.freeze({id,topicId:topic,facet,text,options:RESPONSES});
export const TOPICS=Object.freeze(specs.map(([id,label,facet,stem,contrast,a,b],i)=>Object.freeze({id,label,contrast,core:item(id,id+'.core.v1',facet,stem),followups:Object.freeze([item(id,id+'.a.v1',kinds[i][0],a),item(id,id+'.b.v1',kinds[i][1],b)])})));
export const CORE=Object.freeze(TOPICS.map(t=>t.core));
export const ITEMS=Object.freeze(TOPICS.flatMap(t=>[t.core,...t.followups]));
const RELATIONS=Object.freeze({'effort-energy':['focus','persistence','recovery','sociability','change'],'sensory-fatigue':['sensitivity','filtering','recovery','sociability'],'pressure-stress':['starting','structure','change','planning'],'motivation-effort':['starting','purpose','curiosity','persistence','finishing']});
export function inquiryCatalog(){return {id:INQUIRY_ID,version:INQUIRY_VERSION,referencePeriod:'last_four_weeks',instruction:'Think about the last four weeks in the selected setting. Choose how often each statement applied when you had a relevant opportunity. Include the support and strategies you normally use. There are no right or wrong answers.',maxTopics:MAX_TOPICS,coreCount:CORE.length,topics:TOPICS,measurementKind:'retrospective_self_report',status:'unvalidated_exploratory',administration:{timing:'untimed',modality:'written_statements',variant:'functional-inquiry.v1'},sources:['https://pubmed.ncbi.nlm.nih.gov/29550964/','https://pubmed.ncbi.nlm.nih.gov/40562250/','https://pubmed.ncbi.nlm.nih.gov/18509902/']}}
export function responseFor(value){return RESPONSES.find(r=>r.value===value)}
export function selectedItems(ids){
 if(!Array.isArray(ids)||ids.length>MAX_TOPICS||new Set(ids).size!==ids.length)throw Error('Choose up to four distinct topics');
 const items=[];
 // Array iteration methods skip holes. Validate each slot before changing the session.
 for(let i=0;i<ids.length;i++){
  const topic=Object.hasOwn(ids,i)&&TOPICS.find(t=>t.id===ids[i]);
  if(!topic)throw Error('Choose up to four distinct topics');
  items.push(...topic.followups);
 }
 return items;
}
export function suggestedTopics(answers){return TOPICS.map(t=>{const responseId=answers[t.core.id];return {id:t.id,label:t.label,contrast:t.contrast,responseId,reason:responseId==='varies'?'You reported variation; contrasting experiences may help clarify it.':responseId==='uncertain'?'You were unsure; you may prefer to explore specific situations.':responseId==='not_applicable'||responseId==='declined'?'No substantive core response; explore only if relevant to you.':'Explore separate properties that the original questionnaire combined.',priority:responseId==='varies'?0:responseId==='uncertain'?1:responseId==='not_applicable'||responseId==='declined'?3:2}}).sort((a,b)=>a.priority-b.priority)}
export function isInquiryRecord(r){
 if(!r||typeof r.id!=='string'||!r.id||r.instrumentId!==INQUIRY_ID||r.version!==INQUIRY_VERSION||r.referencePeriod!=='last_four_weeks'||r.consent!==true||!['self','work','learning','home','friends','partner','holiday'].includes(r.contextId)||typeof r.startedAt!=='string'||typeof r.recordedAt!=='string'||!Number.isFinite(Date.parse(r.startedAt))||!Number.isFinite(Date.parse(r.recordedAt))||Date.parse(r.startedAt)>Date.parse(r.recordedAt)||!Array.isArray(r.responses))return false;
 try{
  const items=[...CORE,...selectedItems(r.selectedTopics)];
  return r.responses.length===items.length&&items.every((item,i)=>Object.hasOwn(r.responses,i)&&r.responses[i]?.itemId===item.id&&!!responseFor(r.responses[i]?.responseId));
 }catch{return false}
}
export function loadInquiryRecords(profile){const seen=new Set();return Array.isArray(profile?.inquiryRecords)?profile.inquiryRecords.filter(r=>isInquiryRecord(r)&&!seen.has(r.id)&&seen.add(r.id)):[]}
export function inquiryEvidence(records,{contextId='all',relationId='all'}={}){
 if(!['all','self','work','learning','home','friends','partner','holiday'].includes(contextId)||!(relationId==='all'||Object.hasOwn(RELATIONS,relationId)))throw Error('Unknown evidence filter');
 const topics=relationId==='all'?TOPICS.map(t=>t.id):RELATIONS[relationId];
 const selected=loadInquiryRecords({inquiryRecords:records}).filter(r=>contextId==='all'||r.contextId===contextId);
 const newest=new Map();for(const r of selected){const old=newest.get(r.contextId);if(!old||Date.parse(r.recordedAt)>=Date.parse(old.recordedAt))newest.set(r.contextId,r)}
 return {recordCount:selected.length,relationId,contextId,status:'reported_context_only',causalClaim:false,groups:[...newest.values()].map(r=>({id:r.id,contextId:r.contextId,recordedAt:r.recordedAt,version:r.version,items:ITEMS.filter(i=>topics.includes(i.topicId)).map(i=>{const response=r.responses.find(a=>a.itemId===i.id),option=responseFor(response?.responseId);return {itemId:i.id,topicId:i.topicId,facet:i.facet,text:i.text,status:option?.kind??'not_administered',responseId:response?.responseId??null,label:option?.label??'Not asked'}})}))};
}
