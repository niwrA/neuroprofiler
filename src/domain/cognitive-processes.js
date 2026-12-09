/** Cognitive processes and observable task performance remain distinct.
 * Protocol-specific descriptive summaries, not latent capacity estimates. */
import {RECALL_VARIANTS,isRecallRecord,summarizeRecall} from './sequence-recall.js';
import {RESPONSE_PROTOCOLS,isResponseRecord,summarizeResponse} from './response-speed.js';
import {PATTERN_PROTOCOL,isPatternRecord,summarizePattern} from './pattern-recognition.js';
import {LEARNING_PROTOCOL,loadLearningRecords,summarizeLearning} from './paired-associate-learning.js';
import {resolvePreTaskLink,MAX_PRETASK_MINUTES} from './pre-task-context.js';
export const COGNITION_VERSION='cognitive-processes.1';
const p=(id,label,description,metrics,proposedTask)=>({id,label,description,metrics,proposedTask});
export const PROCESSES=Object.freeze([
 p('processing-speed','Processing speed','Latency of a defined operation, including perceptual, decision and motor components.',['Correct-response latency','Accuracy','Latency variability'],'Simple and choice response tasks, separate device/input protocols'),
 p('short-term-memory','Short-term memory','Temporary retention and retrieval of material.',['Exact recall','Position matches','Retention interval'],'Forward serial recall; future delayed retention and interference tasks'),
 p('working-memory','Working memory','Maintenance and transformation of task-relevant information.',['Correct transformations','Accuracy by load','Effort'],'Reverse serial recall; future independent updating tasks'),
 p('long-term-memory','Long-term memory','Encoding, consolidation, retention and retrieval across longer intervals.',['Acquisition','Delayed recall','Recognition'],'Learning followed by delayed retrieval'),
 p('pattern-recognition','Pattern recognition','Recognition of regularities and generalization to new examples.',['Accuracy','Latency','Transfer'],'Rule induction and novel pattern classification'),
 p('association','Associative processing','Formation and retrieval of associations.',['Acquisition','Cued retrieval','Interference'],'Paired-associate learning'),
 p('attention','Attention','Selection, sustained engagement and disengagement.',['Accuracy over time','Omissions','Variability'],'Sustained and selective attention tasks'),
 p('executive','Executive control','Selection, inhibition, switching and planning of actions.',['Rule-specific errors','Switching cost','Completion'],'Rule switching with separate repeat trials'),
 p('learning','Learning','Changes in performance through experience, retention and transfer.',['Acquisition trajectory','Retention','Transfer'],'Repeated equivalent task forms'),
 p('perception','Perceptual processing','Discrimination and integration of sensory information.',['Discrimination accuracy','Latency','Interference'],'Modality-specific discrimination tasks'),
 p('metacognition','Metacognition','Monitoring and evaluation of personal performance.',['Confidence','Accuracy','Calibration'],'Confidence reports alongside measured outcomes')
]);
const variantProcess=v=>v.responseOrder==='forward'?'short-term-memory':'working-memory';
export const LEARNING_PROCESSES=['long-term-memory','association','learning'];
const protocolsFor=id=>id==='processing-speed'?RESPONSE_PROTOCOLS:id==='pattern-recognition'?[PATTERN_PROTOCOL]:LEARNING_PROCESSES.includes(id)?[LEARNING_PROTOCOL]:RECALL_VARIANTS.filter(v=>variantProcess(v)===id);
export function cognitiveDefinition(){
 return {version:COGNITION_VERSION,status:'exploratory_process_catalog_not_fitted',processes:PROCESSES.map(p=>({...p,availableProtocols:protocolsFor(p.id).map(v=>({id:v.id,label:v.label})),measurementStatus:protocolsFor(p.id).length?'partial_task_coverage':'not_yet_measured'})),modelProperties:['Reference performance under specified conditions','Within-person variability','Physiological and contextual sensitivity','Effort and compensation','Recovery','Practice and learning','Changing baseline'],linkPolicy:{windowMinutes:MAX_PRETASK_MINUTES,method:'explicit_pre_task_reference',historical:'no automatic association'},limitations:['Task outcomes depend on multiple processes; a task does not isolate a mechanism.','No population norms, diagnosis, inferred innate capacity, or fitted individual parameters.','Current recall, response-latency, constrained pattern and paired-associate learning protocols provide partial coverage; other task descriptions are proposals.','Repeated attempts may differ through practice, strategy, sequence difficulty, sensory conditions, administration and measurement error.','Links refer to prior reports, not a simultaneous measurement or a task setting.','Endocrine dates are not automatically attached to task timestamps.']};
}
const admin=r=>({renderer:r.administration.renderer,responseMethod:r.administration.responseMethod,voice:typeof r.administration.voice==='string'?r.administration.voice:null,language:typeof r.administration.language==='string'?r.administration.language:null});
const key=r=>JSON.stringify([r.variantId,r.version,...Object.values(admin(r))]);
function uniqueRecords(state){
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'recallRecords')?state.rawProfile.recallRecords:state.recallRecords;
 if(!Array.isArray(raw))return [];
 const counts=new Map();for(const r of raw)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 return raw.filter(r=>isRecallRecord(r)&&counts.get(r.id)===1);
}
const FACTORS=[{id:'hunger',source:'physiology',label:'Reported hunger'},{id:'sleepiness',source:'physiology',label:'Reported sleepiness'},{id:'irritability',source:'physiology',label:'Reported irritability'},{id:'fatigue',source:'moment',label:'Reported fatigue'},{id:'stress',source:'moment',label:'Reported stress'},{id:'energy',source:'moment',label:'Reported usable energy'},{id:'effort',source:'moment',label:'Reported mental effort'},{id:'sensoryLoad',source:'moment',label:'Reported sensory load'},{id:'timePressure',source:'moment',label:'Reported time pressure'}];
const range=values=>values.reduce(([lo,hi],v)=>[Math.min(lo,v),Math.max(hi,v)],[Infinity,-Infinity]);
function conditionGroups(attempts){
 return FACTORS.map(f=>{
  const groups=new Map();
  for(const a of attempts){
   if(a.preTask.status!=='explicit_pre_task_link')continue;
   const source=a.preTask[f.source];if(!source)continue;
   const value=f.source==='physiology'?source.reports[f.id]:source.responses.find(r=>r.fieldId===f.id)?.responseId;
   if(!/^level_[1-5]$/.test(value||''))continue;
   const k=JSON.stringify([source.contextId,value]);if(!groups.has(k))groups.set(k,{contextId:source.contextId,responseId:value,attempts:[],sourceIds:new Set()});
   const g=groups.get(k);g.attempts.push(a);g.sourceIds.add(source.id);
  }
  return {...f,groups:[...groups.values()].map(g=>({contextId:g.contextId,responseId:g.responseId,attemptCount:g.attempts.length,distinctSourceCount:g.sourceIds.size,attemptIds:g.attempts.map(a=>a.id),exactRange:range(g.attempts.map(a=>a.summary.exactTrials)),positionRange:range(g.attempts.map(a=>a.summary.positionMatches))}))};
 });
}
export function cognitivePerformance(state,{processId}={}){
 const definition=cognitiveDefinition(),process=definition.processes.find(p=>p.id===processId);
 if(!process)throw Error('Unknown cognitive process');
 if(processId==='processing-speed')return responsePerformance(state,process,definition);
 if(processId==='pattern-recognition')return patternPerformance(state,process,definition);
 if(LEARNING_PROCESSES.includes(processId))return learningPerformance(state,process,definition);
 const all=uniqueRecords(state),rows=all.filter(r=>process.availableProtocols.some(v=>v.id===r.variantId)).sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt)||a.id.localeCompare(b.id));
 const groups=new Map();
 for(const r of rows){
  const k=key(r),v=RECALL_VARIANTS.find(v=>v.id===r.variantId);
  if(!groups.has(k))groups.set(k,{id:k,variantId:r.variantId,label:v.label,version:r.version,administration:admin(r),attempts:[]});
  const g=groups.get(k);
  g.attempts.push({id:r.id,startedAt:r.startedAt,recordedAt:r.recordedAt,recordedAttemptOrder:g.attempts.length+1,effort:r.effort,summary:summarizeRecall(r.trials),preTask:resolvePreTaskLink(state,r.preTaskLink,r.startedAt)});
 }
 const protocols=[...groups.values()].map(g=>{
  const starts=new Map();for(const a of g.attempts){const t=Date.parse(a.startedAt);starts.set(t,(starts.get(t)||0)+1);}
  for(const a of g.attempts)if(starts.get(Date.parse(a.startedAt))>1)a.recordedAttemptOrder=null;
  return {...g,attemptCount:g.attempts.length,linkedCount:g.attempts.filter(a=>a.preTask.status==='explicit_pre_task_link').length,observedExactRange:range(g.attempts.map(a=>a.summary.exactTrials)),observedPositionRange:range(g.attempts.map(a=>a.summary.positionMatches)),conditionGroups:conditionGroups(g.attempts)};
 });
 return {version:COGNITION_VERSION,process,attemptCount:rows.length,protocols,status:'descriptive_protocol_specific_performance',causalClaim:false,limitations:definition.limitations};
}

function responsePerformance(state,process,definition){
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'responseRecords')?state.rawProfile.responseRecords:state.responseRecords;
 const rows=Array.isArray(raw)?raw:[],counts=new Map();
 for(const r of rows)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 const valid=rows.filter(r=>isResponseRecord(r)&&counts.get(r.id)===1).sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt)||a.id.localeCompare(b.id));
 const groups=new Map();
 for(const r of valid){
  const a=r.administration,k=JSON.stringify([r.variantId,r.version,a.renderer,a.timingMethod,a.inputMethod,a.deviceContext]);
  if(!groups.has(k))groups.set(k,{id:k,variantId:r.variantId,label:RESPONSE_PROTOCOLS.find(p=>p.id===r.variantId).label,version:r.version,administration:{renderer:a.renderer,timingMethod:a.timingMethod,inputMethod:a.inputMethod,deviceContext:a.deviceContext},attempts:[]});
  const g=groups.get(k);g.attempts.push({id:r.id,startedAt:r.startedAt,recordedAt:r.recordedAt,summary:summarizeResponse(r.trials),preTask:resolvePreTaskLink(state,r.preTaskLink,r.startedAt)});
 }
 const protocols=[...groups.values()].map(g=>({...g,attemptCount:g.attempts.length,linkedCount:g.attempts.filter(a=>a.preTask.status==='explicit_pre_task_link').length}));
 return {version:COGNITION_VERSION,process,attemptCount:valid.length,protocols,status:'descriptive_protocol_specific_performance',causalClaim:false,limitations:[...definition.limitations,'Response latency includes uncalibrated display and input delays. Device context is self-reported; groups do not establish hardware equivalence.']};
}

function patternPerformance(state,process,definition){
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'patternRecords')?state.rawProfile.patternRecords:state.patternRecords;
 const rows=Array.isArray(raw)?raw:[],counts=new Map();
 for(const r of rows)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 const valid=rows.filter(r=>isPatternRecord(r)&&counts.get(r.id)===1).sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt)||a.id.localeCompare(b.id));
 const groups=new Map();
 for(const r of valid){
  const a=r.administration,ruleOrder=r.blocks.map(b=>b.ruleId),k=JSON.stringify([r.variantId,r.version,a.renderer,a.responseMethod,ruleOrder]);
  if(!groups.has(k))groups.set(k,{id:k,variantId:r.variantId,label:PATTERN_PROTOCOL.label,version:r.version,administration:{renderer:a.renderer,responseMethod:a.responseMethod},ruleOrder,attempts:[]});
  const g=groups.get(k);g.attempts.push({id:r.id,startedAt:r.startedAt,recordedAt:r.recordedAt,effort:r.effort,summary:summarizePattern(r.blocks),preTask:resolvePreTaskLink(state,r.preTaskLink,r.startedAt)});
 }
 const protocols=[...groups.values()].map(g=>({...g,attemptCount:g.attempts.length,linkedCount:g.attempts.filter(a=>a.preTask.status==='explicit_pre_task_link').length}));
 return {version:COGNITION_VERSION,process,attemptCount:valid.length,protocols,status:'descriptive_protocol_specific_performance',causalClaim:false,limitations:[...definition.limitations,'Rule identification uses supplied candidates; instructed application is not spontaneous transfer. Even matching rule order does not establish equal difficulty or prior familiarity.']};
}

const delayBand=ms=>ms<30*60000?'5-29_minutes':ms<120*60000?'30-119_minutes':ms<24*3600000?'2-24_hours':ms<72*3600000?'1-3_days':'3+_days';
function learningPerformance(state,process,definition){
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'learningRecords')?state.rawProfile.learningRecords:state.learningRecords;
 const delayed=process.id==='long-term-memory';
 const rows=loadLearningRecords({learningRecords:raw}).filter(r=>!delayed||r.delayed).sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt)||a.id.localeCompare(b.id));
 const groups=new Map();
 for(const r of rows){
  const summary=summarizeLearning(r),a=delayed?r.delayed.administration:r.administration,band=delayed?delayBand(summary.delayed.intervalMs):null;
  const k=JSON.stringify([r.variantId,r.version,r.plan.formId,a.renderer,a.responseMethod,r.administration.responseMethod,band]);
  if(!groups.has(k))groups.set(k,{id:k,variantId:r.variantId,label:LEARNING_PROTOCOL.label,version:r.version,formId:r.plan.formId,phase:delayed?'delayed':'acquisition',administration:{renderer:a.renderer,responseMethod:a.responseMethod,...(delayed?{acquisitionResponseMethod:r.administration.responseMethod}:{} )},...(delayed?{delayBand:band}:{}),attempts:[]});
  const startedAt=delayed?r.delayed.startedAt:r.startedAt;
  groups.get(k).attempts.push({id:r.id,startedAt,recordedAt:delayed?r.delayed.completedAt:r.acquiredAt,summary,preTask:resolvePreTaskLink(state,delayed?r.delayed.preTaskLink:r.acquisitionPreTaskLink,startedAt)});
 }
 const protocols=[...groups.values()].map(g=>({...g,attemptCount:g.attempts.length,linkedCount:g.attempts.filter(a=>a.preTask.status==='explicit_pre_task_link').length}));
 return {version:COGNITION_VERSION,process,attemptCount:rows.length,protocols,status:'descriptive_protocol_specific_performance',causalClaim:false,limitations:[...definition.limitations,'Association and learning show the same acquisition evidence, not independent observations.','English word material, form familiarity and retrieval practice influence performance.','Delayed retrieval is an exploratory observation at the recorded interval, not a pure estimate of consolidation or long-term memory capacity. Delay bands are descriptive; exact intervals may differ.']};
}
