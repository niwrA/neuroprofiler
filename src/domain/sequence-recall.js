/** Exploratory forward and backward serial digit recall. No normative scoring or clinical inference. */
import {isPreTaskLink} from './pre-task-context.js';
export const RECALL_VERSION='1.0.0';
export const RECALL_LENGTHS=Object.freeze([2,3,3,4,4,5,5]);
export const DIGITS=Object.freeze(['1','2','3','4','5','6','7','8','9']);
export const EFFORT_OPTIONS=Object.freeze(['very_low','low','moderate','high','very_high','not_reported']);
export const RECALL_VARIANTS=Object.freeze([
 Object.freeze({id:'digit-recall.visual.self-paced.v1',label:'Visual digits',modality:'visual',instrumentId:'forward-serial-digit-recall',responseOrder:'forward',instruction:'Look at one digit at a time. When ready, advance. After the last digit, enter the sequence in the same order.'}),
 Object.freeze({id:'digit-recall.spoken.self-paced.v1',label:'Spoken digits',modality:'auditory',instrumentId:'forward-serial-digit-recall',responseOrder:'forward',instruction:'Listen to one spoken digit at a time. Confirm each digit was heard. After the last digit, enter the sequence in the same order.'}),
 Object.freeze({id:'digit-recall.visual.reverse.self-paced.v1',label:'Visual digits — reverse order',modality:'visual',instrumentId:'backward-serial-digit-recall',responseOrder:'reverse',instruction:'Look at one digit at a time. When ready, advance. After the last digit, enter the sequence in reverse order.'}),
 Object.freeze({id:'digit-recall.spoken.reverse.self-paced.v1',label:'Spoken digits — reverse order',modality:'auditory',instrumentId:'backward-serial-digit-recall',responseOrder:'reverse',instruction:'Listen to one spoken digit at a time. Confirm each digit was heard. After the last digit, enter the sequence in reverse order.'}),
]);
export function recallCatalog(){
 return {instrumentId:'forward-serial-digit-recall',version:RECALL_VERSION,evidence:'unvalidated_exploratory',constructQuestion:'How accurately do I reproduce a short sequence under these particular conditions?',variants:RECALL_VARIANTS,instruments:[{id:'forward-serial-digit-recall',label:'Recall in original order',responseOrder:'forward'},{id:'backward-serial-digit-recall',label:'Recall in reverse order',responseOrder:'reverse'}],protocol:{practiceTrials:1,scoredTrials:6,sequenceLengths:RECALL_LENGTHS.slice(1),presentation:'serial_self_paced',responseTiming:'untimed',replay:'not_permitted',response:'variant_specific_digit_order',comparability:'not_established',scoring:'exact_sequence_and_position_matches',limitations:['Self-paced exposure varies between trials.','Digit recall depends on attention, perception, encoding, strategy and response method.','Visual and spoken versions are not interchangeable.','Forward and reverse recall are separate tasks; differences do not isolate a single cognitive mechanism.','No population norms or diagnostic thresholds.']},digits:DIGITS,effortOptions:EFFORT_OPTIONS};
}
export function generateRecallSequences(random=Math.random){
 return RECALL_LENGTHS.map(length=>Array.from({length},()=>{const r=random();if(!Number.isFinite(r)||r<0||r>=1)throw RangeError('Random source outside [0,1)');return DIGITS[Math.floor(r*DIGITS.length)];}));
}
function everyEntry(entries, valid) {
 for(let i=0;i<entries.length;i++)if(!Object.hasOwn(entries,i)||!valid(entries[i],i))return false;
 return true;
}
export function scoreRecallTrial(sequence,response,responseOrder='forward'){
 if(!['forward','reverse'].includes(responseOrder))throw RangeError('Unknown response order');
 if(!Array.isArray(sequence)||!Array.isArray(response)||sequence.length!==response.length||!everyEntry(sequence,d=>DIGITS.includes(d))||!everyEntry(response,d=>DIGITS.includes(d)))throw TypeError('Invalid sequence or response');
 const target=responseOrder==='reverse'?[...sequence].reverse():sequence;
 const positionMatches=target.reduce((n,d,i)=>n+Number(d===response[i]),0);
 return {length:sequence.length,positionMatches,exact:positionMatches===sequence.length};
}
export function summarizeRecall(trials){
 const measured=trials.filter(t=>!t.practice);
 return {completedTrials:measured.length,exactTrials:measured.filter(t=>t.exact).length,positionMatches:measured.reduce((n,t)=>n+t.positionMatches,0),positions:measured.reduce((n,t)=>n+t.length,0),byLength:[3,4,5].map(length=>{const rows=measured.filter(t=>t.length===length);return {length,trials:rows.length,exactTrials:rows.filter(t=>t.exact).length};}),evidence:'descriptive_task_performance',diagnostic:false};
}
export function isRecallRecord(r){
 const variant=RECALL_VARIANTS.find(v=>v.id===r?.variantId);
 if(r&&Object.hasOwn(r,'preTaskLink')&&!isPreTaskLink(r.preTaskLink))return false;
 if(!r||!variant||typeof r.id!=='string'||!r.id||r.instrumentId!==variant.instrumentId||r.version!==RECALL_VERSION||!RECALL_VARIANTS.some(v=>v.id===r.variantId)||!Number.isFinite(Date.parse(r.startedAt))||!Number.isFinite(Date.parse(r.recordedAt))||Date.parse(r.recordedAt)<Date.parse(r.startedAt)||r.consent!==true||!EFFORT_OPTIONS.includes(r.effort)||!Array.isArray(r.trials)||r.trials.length!==RECALL_LENGTHS.length||!r.administration||typeof r.administration.renderer!=='string'||!['keyboard','touch','mouse','mixed','other','not_reported'].includes(r.administration.responseMethod))return false;
 if(RECALL_VARIANTS.find(v=>v.id===r.variantId).modality==='auditory'&&(typeof r.administration.voice!=='string'||!r.administration.voice||typeof r.administration.language!=='string'||!r.administration.language))return false;
 return everyEntry(r.trials,(t,i)=>{try{const score=scoreRecallTrial(t.sequence,t.response,variant.responseOrder);return t.practice===(i===0)&&score.length===RECALL_LENGTHS[i]&&t.length===score.length&&t.positionMatches===score.positionMatches&&t.exact===score.exact;}catch{return false;}});
}
export function loadRecallRecords(profile){
 const seen=new Set();
 return Array.isArray(profile?.recallRecords)?profile.recallRecords.filter(r=>isRecallRecord(r)&&!seen.has(r.id)&&seen.add(r.id)):[];
}
