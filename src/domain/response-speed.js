/** Exploratory browser response-latency tasks. Timings are renderer reports,
 * not verified physical stimulus or hardware response onset. */
import {isPreTaskLink} from './pre-task-context.js';
export const RESPONSE_VERSION='response-speed.1';
export const RESPONSE_PROTOCOLS=Object.freeze([
 {id:'simple-visual.v1',label:'Simple visual reaction',targets:['go'],instruction:'Respond when GO appears.'},
 {id:'choice-visual.v1',label:'Two-choice visual reaction',targets:['left','right'],instruction:'Respond on the side indicated by LEFT or RIGHT.'}
]);
export const PRACTICE=2,SCORED=12,MIN_DELAY=800,MAX_DELAY=1800,DEADLINE=3000,MIN_LATENCY=100;
export const INPUT_METHODS=['keyboard','touch','mouse'];
export function responseDefinition(){return {version:RESPONSE_VERSION,protocols:RESPONSE_PROTOCOLS,practiceTrials:PRACTICE,scoredTrials:SCORED,delayMs:[MIN_DELAY,MAX_DELAY],deadlineMs:DEADLINE,anticipationThresholdMs:MIN_LATENCY,inputMethods:INPUT_METHODS,timingMethod:'browser-frame-callback-to-input-handler.v1',limitations:['Latency includes perception, decision, motor response, display/input hardware and software delay.','The frame callback precedes actual display refresh; latency is not calibrated to physical onset.','Compare only the same protocol and reported administration; even these may differ in hardware and conditions.','Early responses, wrong choices and omissions remain in the denominator. Anticipatory responses below 100 ms are flagged by a provisional rule, not a physiological diagnosis.','No population norms, causal effect, diagnostic threshold or estimate of pure processing speed.']}}
const protocol=id=>RESPONSE_PROTOCOLS.find(p=>p.id===id);
export function createResponsePlan(variantId,random=Math.random){
 const p=protocol(variantId);if(!p)throw Error('Unknown response protocol');
 const rnd=()=>{const v=random();if(!Number.isFinite(v)||v<0||v>=1)throw Error('Invalid random source');return v};
 const targets=n=>{const a=Array.from({length:n},(_,i)=>p.targets[i%p.targets.length]);for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 return [...targets(PRACTICE),...targets(SCORED)].map((target,i)=>({target,practice:i<PRACTICE,delayMs:MIN_DELAY+Math.floor(rnd()*(MAX_DELAY-MIN_DELAY+1))}));
}
export function classifyResponse({target,response,latencyMs,phase}){
 if(phase==='waiting'&&response!==null&&latencyMs===null)return 'early';
 if(phase!=='stimulus')throw Error('Invalid response phase');
 if(response===null&&latencyMs===null)return 'omission';
 if(typeof response!=='string'||!Number.isFinite(latencyMs)||latencyMs<0||latencyMs>DEADLINE)throw Error('Invalid renderer latency');
 if(latencyMs<MIN_LATENCY)return 'anticipatory';
 return response===target?'correct':'incorrect';
}
const median=values=>{const a=[...values].sort((a,b)=>a-b),i=Math.floor(a.length/2);return a.length?a.length%2?a[i]:(a[i-1]+a[i])/2:null};
export function summarizeResponse(trials){
 const scored=trials.filter(t=>!t.practice),counts=Object.fromEntries(['correct','incorrect','early','anticipatory','omission'].map(k=>[k,scored.filter(t=>t.outcome===k).length]));
 const latencies=scored.filter(t=>t.outcome==='correct').map(t=>t.latencyMs),m=median(latencies);
 return {completedTrials:scored.length,...counts,medianCorrectMs:m,madCorrectMs:m===null?null:median(latencies.map(x=>Math.abs(x-m))),correctRangeMs:latencies.length?[Math.min(...latencies),Math.max(...latencies)]:null,evidence:'descriptive_browser_task_performance'};
}
export function validResponseAdministration(a){return !!a&&Object.keys(a).length===4&&a.renderer==='vue-response-v1'&&INPUT_METHODS.includes(a.inputMethod)&&['same_device','other_device','not_reported'].includes(a.deviceContext)&&a.timingMethod==='browser-frame-callback-to-input-handler.v1'}
export function isResponseRecord(r){
 try{
 const p=protocol(r?.variantId);if(!p||r.version!==RESPONSE_VERSION||typeof r.id!=='string'||!r.id||r.consent!==true||!validResponseAdministration(r.administration)||!Number.isFinite(Date.parse(r.startedAt))||!Number.isFinite(Date.parse(r.recordedAt))||Date.parse(r.recordedAt)<Date.parse(r.startedAt)||!Array.isArray(r.trials)||r.trials.length!==PRACTICE+SCORED)return false;
 if(Object.hasOwn(r,'preTaskLink')&&!isPreTaskLink(r.preTaskLink))return false;
 for(let i=0;i<r.trials.length;i++){const t=r.trials[i];if(!t||t.practice!==(i<PRACTICE)||!p.targets.includes(t.target)||!Number.isInteger(t.delayMs)||t.delayMs<MIN_DELAY||t.delayMs>MAX_DELAY||!(t.response===null||p.targets.includes(t.response))||classifyResponse(t)!==t.outcome)return false}
 return p.targets.every(target=>r.trials.slice(PRACTICE).filter(t=>t.target===target).length===SCORED/p.targets.length);
 }catch{return false}
}
export function loadResponseRecords(profile){
 const raw=profile?.responseRecords;if(!Array.isArray(raw))return [];
 const counts=new Map();for(const r of raw)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 return raw.filter(r=>counts.get(r?.id)===1&&isResponseRecord(r));
}
