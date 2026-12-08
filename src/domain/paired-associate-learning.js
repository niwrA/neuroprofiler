/** Exploratory verbal paired-associate learning. Not a validated memory test. */
import {isPreTaskLink} from './pre-task-context.js';
export const LEARNING_VERSION='paired-associate-learning.1';
export const LEARNING_PROTOCOL={id:'verbal-pairs-recall-recognition.en.v1',label:'Verbal paired-associate learning (English)'};
export const ROUNDS=3;
export const PAIRS=6;
export const MIN_DELAY_MS=5*60*1000;
export const LEARNING_METHODS=['keyboard','touch','mouse','mixed','other','not_reported'];
export function validLearningAdministration(a){return !!a&&Object.keys(a).length===2&&a.renderer==='vue-verbal-pairs-v1'&&LEARNING_METHODS.includes(a.responseMethod)}
const defaultAdmin=()=>({renderer:'vue-verbal-pairs-v1',responseMethod:'not_reported'});
const BANKS=[
 [['anchor','velvet',['copper','marble','satin']],['candle','harbor',['forest','valley','island']],['ladder','lemon',['melon','peach','plum']],['ribbon','piano',['violin','flute','drum']],['mirror','basket',['bucket','bottle','barrel']],['button','cloud',['rain','snow','mist']]],
 [['pencil','garden',['meadow','orchard','field']],['window','silver',['bronze','nickel','steel']],['blanket','river',['ocean','stream','lake']],['ticket','carrot',['onion','celery','radish']],['hammer','feather',['wool','fur','leather']],['pillow','castle',['tower','palace','cottage']]]
];
const validDate=t=>typeof t==='string'&&Number.isFinite(Date.parse(t));
const validText=t=>typeof t==='string'&&t.length<=100;
const normalize=t=>t.trim().toLowerCase();
const shuffle=(items,random)=>{const a=[...items];for(let i=a.length-1;i>0;i--){const x=random();if(!Number.isFinite(x)||x<0||x>=1)throw Error('Invalid random source');const j=Math.floor(x*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const formIds=['form-a','form-b'];
export function learningDefinition(){return {version:LEARNING_VERSION,protocols:[LEARNING_PROTOCOL],forms:formIds,rounds:ROUNDS,pairs:PAIRS,minimumDelayMs:MIN_DELAY_MS,inputMethods:LEARNING_METHODS,limitations:['English word associations; language familiarity and reading affect results.','Forms are not difficulty-equated; repeated exposure and recall practice affect later outcomes.','Self-paced study and fixed rounds do not establish an acquisition rate or memory capacity.','Delayed cued recall precedes recognition, so testing can influence recognition.','Only the first potential delayed exposure belongs to this protocol; interruption or cancellation is not a score and cannot be retried as unseen material. No intervening exposure can be ruled out.','Elapsed time is not a measure of sleep or consolidation; no causal claims or norms.']}}
export function createLearningPlan(formId,random=Math.random){
 const bank=BANKS[formIds.indexOf(formId)];if(!bank)throw Error('Unknown learning form');
 const pairs=shuffle(bank.map(([cue,target,distractors])=>({cue,target,choices:shuffle([target,...distractors],random)})),random);
 const cues=pairs.map(p=>p.cue);
 return {formId,pairs,acquisitionOrders:Array.from({length:ROUNDS},()=>shuffle(cues,random)),recallOrder:shuffle(cues,random),recognitionOrder:shuffle(cues,random)};
}
const sameSet=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===b.length&&a.every(x=>b.includes(x));
export function isLearningPlan(p){
 try{const bank=BANKS[formIds.indexOf(p?.formId)];if(!bank||!Array.isArray(p.pairs)||p.pairs.length!==PAIRS)return false;
 const cues=bank.map(x=>x[0]);if(!sameSet(p.pairs.map(x=>x.cue),cues))return false;
 for(const pair of p.pairs){const row=bank.find(x=>x[0]===pair.cue);if(pair.target!==row[1]||!sameSet(pair.choices,[row[1],...row[2]]))return false}
 return Array.isArray(p.acquisitionOrders)&&p.acquisitionOrders.length===ROUNDS&&p.acquisitionOrders.every(o=>sameSet(o,cues))&&sameSet(p.recallOrder,cues)&&sameSet(p.recognitionOrder,cues);
 }catch{return false}
}
const pairFor=(plan,cue)=>plan.pairs.find(p=>p.cue===cue);
const responseValid=(plan,cue,response,recognition)=>response===null||(validText(response)&&(!recognition||pairFor(plan,cue).choices.includes(response)));
const correct=(plan,cue,response)=>response!==null&&normalize(response)===pairFor(plan,cue).target;
function validResponses(plan,rows,order,recognition=false){
 return Array.isArray(rows)&&rows.length===order.length&&rows.every((r,i)=>r&&r.cue===order[i]&&responseValid(plan,r.cue,r.response,recognition));
}
function score(plan,rows){return {correct:rows.filter(r=>correct(plan,r.cue,r.response)).length,omitted:rows.filter(r=>r.response===null||normalize(r.response)==='').length,total:rows.length}}
export function summarizeAcquisition(record){
 return {rounds:record.rounds.map((rows,index)=>({round:index+1,...score(record.plan,rows)}))};
}
export function summarizeLearning(record){
 const acquisition=summarizeAcquisition(record);
 if(!record.delayed)return {...acquisition,delayed:null};
 return {...acquisition,delayed:{intervalMs:Date.parse(record.delayed.startedAt)-Date.parse(record.acquiredAt),recall:score(record.plan,record.delayed.recall),recognition:score(record.plan,record.delayed.recognition)}};
}
export function isLearningRecord(r){
 try{
 if(!r||typeof r.id!=='string'||!r.id||r.version!==LEARNING_VERSION||r.variantId!==LEARNING_PROTOCOL.id||r.consent!==true||!validDate(r.startedAt)||!validDate(r.acquiredAt)||Date.parse(r.acquiredAt)<Date.parse(r.startedAt)||!isLearningPlan(r.plan)||!Array.isArray(r.rounds)||r.rounds.length!==ROUNDS||!r.rounds.every((rows,i)=>validResponses(r.plan,rows,r.plan.acquisitionOrders[i])))return false;
 if(!validLearningAdministration(r.administration)||Object.hasOwn(r,'acquisitionPreTaskLink')&&!isPreTaskLink(r.acquisitionPreTaskLink))return false;
 if(Object.hasOwn(r,'delayedExposureAt')&&(!validDate(r.delayedExposureAt)||Date.parse(r.delayedExposureAt)-Date.parse(r.acquiredAt)<MIN_DELAY_MS))return false;
 if(r.delayed===null)return true;
 const d=r.delayed;
 return !!d&&validLearningAdministration(d.administration)&&(!Object.hasOwn(d,'preTaskLink')||isPreTaskLink(d.preTaskLink))&&r.delayedExposureAt===d.startedAt&&validDate(d.startedAt)&&validDate(d.completedAt)&&Date.parse(d.startedAt)-Date.parse(r.acquiredAt)>=MIN_DELAY_MS&&Date.parse(d.completedAt)>=Date.parse(d.startedAt)&&validResponses(r.plan,d.recall,r.plan.recallOrder)&&validResponses(r.plan,d.recognition,r.plan.recognitionOrder,true);
 }catch{return false}
}
/** A partial acquisition is transient. A completed acquisition can be persisted,
 * then reopened for one delayed session. Caller owns durable commit and profile scope. */
export function createLearningSession({id,formId,startedAt,random=Math.random,administration=defaultAdmin(),preTaskLink}){
 if(typeof id!=='string'||!id||!validDate(startedAt)||!validLearningAdministration(administration)||(preTaskLink!==undefined&&!isPreTaskLink(preTaskLink)))throw Error('Invalid session');
 return {id,plan:createLearningPlan(formId,random),startedAt,administration:{...administration},...(preTaskLink?{acquisitionPreTaskLink:{...preTaskLink}}:{}),phase:'study',round:0,index:0,rounds:[],recall:[],recognition:[]};
}
export function resumeLearningSession(record,startedAt,{administration=defaultAdmin(),preTaskLink}={}){
 if(!isLearningRecord(record)||record.delayed!==null||Object.hasOwn(record,'delayedExposureAt')||!validDate(startedAt)||Date.parse(startedAt)-Date.parse(record.acquiredAt)<MIN_DELAY_MS||!validLearningAdministration(administration)||(preTaskLink!==undefined&&!isPreTaskLink(preTaskLink)))throw Error('Delayed session unavailable');
 return {id:record.id,plan:structuredClone(record.plan),startedAt:record.startedAt,acquiredAt:record.acquiredAt,administration:{...record.administration},...(record.acquisitionPreTaskLink?{acquisitionPreTaskLink:{...record.acquisitionPreTaskLink}}:{}),delayedStartedAt:startedAt,delayedAdministration:{...administration},...(preTaskLink?{delayedPreTaskLink:{...preTaskLink}}:{}),phase:'delayed-recall',round:ROUNDS,index:0,rounds:structuredClone(record.rounds),recall:[],recognition:[]};
}
const token=s=>[s.id,s.phase,s.round,s.index].join(':');
const activeOrder=s=>s.phase==='acquisition'||s.phase==='feedback'?s.plan.acquisitionOrders[s.round]:s.phase==='delayed-recall'?s.plan.recallOrder:s.plan.recognitionOrder;
export function learningView(s){
 const base={id:s.id,token:token(s),phase:s.phase,round:s.round+1,totalRounds:ROUNDS,item:s.index+1,totalItems:PAIRS};
 if(s.phase==='study')return {...base,pairs:s.plan.pairs.map(({cue,target})=>({cue,target}))};
 if(['acquisition','feedback','delayed-recall','recognition'].includes(s.phase)){
 const cue=activeOrder(s)[s.index],p=pairFor(s.plan,cue);
 return {...base,cue,...(s.phase==='feedback'?{target:p.target}:{}),...(s.phase==='recognition'?{choices:[...p.choices]}:{})};
 }
 if(s.phase==='acquired')return {...base,summary:summarizeAcquisition(s)};
 return base;
}
export function advanceLearning(session,event){
 if(!session||!event||event.token!==token(session))throw Error('Stale learning action');
 const s=structuredClone(session);
 const nextItem=phase=>{s.index++;if(s.index===PAIRS){s.index=0;s.phase=phase}};
 switch(s.phase){
 case 'study':
  if(event.type!=='next')break;
  s.rounds.push([]);s.phase='acquisition';return s;
 case 'acquisition':
  if(event.type!=='answer')break;
  {const cue=activeOrder(s)[s.index];if(!responseValid(s.plan,cue,event.response,false))throw Error('Invalid response');s.rounds[s.round].push({cue,response:event.response});s.phase='feedback';return s;}
 case 'feedback':
  if(event.type!=='next')break;
  s.index++;if(s.index===PAIRS){s.index=0;if(s.round+1===ROUNDS)s.phase='acquired';else{s.round++;s.phase='study'}}else s.phase='acquisition';return s;
 case 'delayed-recall':
 case 'recognition':
  if(event.type!=='answer')break;
  {const recognition=s.phase==='recognition',cue=activeOrder(s)[s.index];if(!responseValid(s.plan,cue,event.response,recognition))throw Error('Invalid response');(recognition?s.recognition:s.recall).push({cue,response:event.response});nextItem(recognition?'complete':'recognition');return s;}
 }
 throw Error('Action not allowed in current phase');
}
export function finishLearning(session,{recordedAt,consent}){
 const s=session;
 if(!s||consent!==true||!['acquired','complete'].includes(s.phase))throw Error('Explicit consent and completed phase required');
 const record={id:s.id,version:LEARNING_VERSION,variantId:LEARNING_PROTOCOL.id,consent:true,plan:structuredClone(s.plan),startedAt:s.startedAt,administration:{...s.administration},...(s.acquisitionPreTaskLink?{acquisitionPreTaskLink:{...s.acquisitionPreTaskLink}}:{}),acquiredAt:s.phase==='acquired'?(s.acquiredAt??recordedAt):s.acquiredAt,rounds:structuredClone(s.rounds),...(s.phase==='complete'?{delayedExposureAt:s.delayedStartedAt}:{}),delayed:s.phase==='acquired'?null:{startedAt:s.delayedStartedAt,completedAt:recordedAt,administration:{...s.delayedAdministration},...(s.delayedPreTaskLink?{preTaskLink:{...s.delayedPreTaskLink}}:{}),recall:structuredClone(s.recall),recognition:structuredClone(s.recognition)}};
 if(!isLearningRecord(record))throw Error('Invalid completed record');return record;
}

export function loadLearningRecords(profile){
 const raw=profile?.learningRecords;if(!Array.isArray(raw))return [];
 const counts=new Map();for(const r of raw)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 return raw.filter(r=>counts.get(r?.id)===1&&isLearningRecord(r));
}
