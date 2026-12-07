/** Cognitive processes and observable task performance remain distinct.
 * Protocol-specific descriptive summaries, not latent capacity estimates. */
import {RECALL_VARIANTS,isRecallRecord,summarizeRecall} from './sequence-recall.js';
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
 p('metacognition','Metacognition','Monitoring and evaluation of one's own performance.',['Confidence','Accuracy','Calibration'],'Confidence reports alongside measured outcomes')
]);
const variantProcess=v=>v.responseOrder==='forward'?'short-term-memory':'working-memory';
export function cognitiveDefinition(){
 return {version:COGNITION_VERSION,status:'exploratory_process_catalog_not_fitted',processes:PROCESSES.map(p=>({...p,availableProtocols:RECALL_VARIANTS.filter(v=>variantProcess(v)===p.id).map(v=>({id:v.id,label:v.label})),measurementStatus:RECALL_VARIANTS.some(v=>variantProcess(v)===p.id)?'partial_task_coverage':'not_yet_measured'})),modelProperties:['Reference performance under specified conditions','Within-person variability','Physiological and contextual sensitivity','Effort and compensation','Recovery','Practice and learning','Changing baseline'],linkPolicy:{windowMinutes:MAX_PRETASK_MINUTES,method:'explicit_pre_task_reference',historical:'no automatic association'},limitations:['Task outcomes depend on multiple processes; a task does not isolate a mechanism.','No population norms, diagnosis, inferred innate capacity, or fitted individual parameters.','Only the current recall protocols are implemented here; other task descriptions are proposals.','Repeated attempts may differ through practice, strategy, sequence difficulty, sensory conditions, administration and measurement error.','Links refer to prior reports, not a simultaneous measurement or a task setting.','Endocrine dates are not automatically attached to task timestamps.']};
}
const admin=r=>({renderer:r.administration.renderer,responseMethod:r.administration.responseMethod,voice:r.administration.voice??null,language:r.administration.language??null});
const key=r=>JSON.stringify([r.variantId,r.version,...Object.values(admin(r))]);
function uniqueRecords(state){
 const raw=state.rawProfile&&Object.hasOwn(state.rawProfile,'recallRecords')?state.rawProfile.recallRecords:state.recallRecords;
 if(!Array.isArray(raw))return [];
 const counts=new Map();for(const r of raw)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 return raw.filter(r=>isRecallRecord(r)&&counts.get(r.id)===1);
}
export function cognitivePerformance(state,{processId}={}){
 const definition=cognitiveDefinition(),process=definition.processes.find(p=>p.id===processId);
 if(!process)throw Error('Unknown cognitive process');
 const all=uniqueRecords(state),rows=all.filter(r=>process.availableProtocols.some(v=>v.id===r.variantId)).sort((a,b)=>Date.parse(a.startedAt)-Date.parse(b.startedAt)||a.id.localeCompare(b.id));
 const groups=new Map();
 for(const r of rows){
  const k=key(r),v=RECALL_VARIANTS.find(v=>v.id===r.variantId);
  if(!groups.has(k))groups.set(k,{id:k,variantId:r.variantId,label:v.label,version:r.version,administration:admin(r),attempts:[]});
  const g=groups.get(k);
  g.attempts.push({id:r.id,startedAt:r.startedAt,recordedAt:r.recordedAt,recordedAttemptOrder:g.attempts.length+1,effort:r.effort,summary:summarizeRecall(r.trials),preTask:resolvePreTaskLink(state,r.preTaskLink,r.startedAt)});
 }
 const protocols=[...groups.values()].map(g=>({...g,attemptCount:g.attempts.length,linkedCount:g.attempts.filter(a=>a.preTask.status==='explicit_pre_task_link').length,observedExactRange:[Math.min(...g.attempts.map(a=>a.summary.exactTrials)),Math.max(...g.attempts.map(a=>a.summary.exactTrials))],observedPositionRange:[Math.min(...g.attempts.map(a=>a.summary.positionMatches)),Math.max(...g.attempts.map(a=>a.summary.positionMatches))]}));
 return {version:COGNITION_VERSION,process,attemptCount:rows.length,protocols,status:'descriptive_protocol_specific_performance',causalClaim:false,limitations:definition.limitations};
}
