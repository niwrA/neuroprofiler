/** Exploratory rule identification and instructed near-transfer.
 * Candidate rules are provided; no claim of open-ended induction or latent ability. */
import {isPreTaskLink} from './pre-task-context.js';
export const PATTERN_VERSION='pattern-recognition.1';
export const PATTERN_PROTOCOL={id:'feature-rule-identification-application.v1',label:'Feature rule identification and application'};
export const RULES=[
 {id:'shape',label:'Same shape'}, {id:'quantity',label:'Same quantity'},
 {id:'both',label:'Both shape and quantity match'}, {id:'one',label:'Exactly one of shape and quantity matches'}
];
export const EFFORT=['not_reported','low','moderate','high','very_high','uncertain','declined'];
export const METHODS=['keyboard','touch','mouse','mixed','other','not_reported'];
const EXAMPLE_SHAPES=['circle','square','triangle'],NEW_SHAPES=['diamond','star','cross'];
const matches=(rule,p)=>{const a=p.left.shape===p.right.shape,b=p.left.quantity===p.right.quantity;
 switch(rule){case 'shape':return a;case 'quantity':return b;case 'both':return a&&b;case 'one':return a!==b;default:throw Error('Unknown rule')}}
export const ruleMatches=matches;
const validSide=(s,shapes,quantities)=>!!s&&Object.keys(s).length===2&&shapes.includes(s.shape)&&quantities.includes(s.quantity);
const validPair=(p,shapes,quantities)=>!!p&&Object.keys(p).length===2&&validSide(p.left,shapes,quantities)&&validSide(p.right,shapes,quantities);
const category=p=>String(Number(p.left.shape===p.right.shape))+String(Number(p.left.quantity===p.right.quantity));
const key=p=>JSON.stringify([p.left.shape,p.left.quantity,p.right.shape,p.right.quantity]);
const pairs=(shapes,quantities)=>shapes.flatMap(shape=>quantities.flatMap(quantity=>shapes.flatMap(other=>quantities.map(n=>({left:{shape,quantity},right:{shape:other,quantity:n}})))));
function shuffle(rows,random){const a=[...rows];for(let i=a.length-1;i>0;i--){const v=random();if(!Number.isFinite(v)||v<0||v>=1)throw Error('Invalid random source');const j=Math.floor(v*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
export function createPatternPlan(random=Math.random){
 return shuffle(RULES,random).slice(0,2).map(rule=>{
  const pool=shuffle(pairs(EXAMPLE_SHAPES,[1,2,3]),random);
  const examples=shuffle(['00','01','10','11'].map(c=>pool.find(p=>category(p)===c)),random).map(pair=>({pair,match:matches(rule.id,pair)}));
  const novel=shuffle(pairs(NEW_SHAPES,[4,5,6]),random);
  const items=shuffle([...novel.filter(p=>matches(rule.id,p)).slice(0,3),...novel.filter(p=>!matches(rule.id,p)).slice(0,3)],random);
  return {ruleId:rule.id,examples,items};
 });
}
export function patternDefinition(){return {version:PATTERN_VERSION,protocols:[PATTERN_PROTOCOL],rules:RULES,blocks:2,examplesPerBlock:4,applicationPerBlock:6,effortOptions:EFFORT,inputMethods:METHODS,limitations:['Rule identification is constrained to four supplied candidates. This is not unconstrained discovery or a general reasoning test.','Application follows explicit revelation of the rule, with new shapes and quantities. It is instructed near-transfer, not independent spontaneous generalization.','Rule combinations and example sets differ; practice and prior familiarity may influence performance.','Untimed responses; renderer-reported elapsed duration includes reading, thinking and motor/input time, not calibrated processing speed.','No population norms, latent capacity estimates, learning-rate estimates or causal inference.']}}
const elapsed=v=>Number.isFinite(v)&&v>=0&&v<=86400000;
export function validPatternAdministration(a){return !!a&&Object.keys(a).length===2&&a.renderer==='vue-feature-rule-v1'&&METHODS.includes(a.responseMethod)}
export function validPatternChoice(value,phase){return phase==='identify'?RULES.some(r=>r.id===value)||value==='uncertain':phase==='apply'&&['match','nonmatch','uncertain'].includes(value)}
export function validPatternElapsed(v){return elapsed(v)}
export function summarizePattern(blocks){
 return {identification:{correct:blocks.filter(b=>b.identification.response===b.ruleId).length,uncertain:blocks.filter(b=>b.identification.response==='uncertain').length,total:blocks.length},application:{correct:blocks.reduce((n,b)=>n+b.application.filter(a=>a.response===(matches(b.ruleId,a.pair)?'match':'nonmatch')).length,0),uncertain:blocks.reduce((n,b)=>n+b.application.filter(a=>a.response==='uncertain').length,0),total:blocks.reduce((n,b)=>n+b.application.length,0)},blocks:blocks.map(b=>({ruleId:b.ruleId,identified:b.identification.response===b.ruleId,identificationResponse:b.identification.response,identificationMs:b.identification.elapsedMs,applicationCorrect:b.application.filter(a=>a.response===(matches(b.ruleId,a.pair)?'match':'nonmatch')).length,applicationTotal:b.application.length,applicationMs:b.application.map(a=>a.elapsedMs)}))};
}
export function isPatternRecord(r){
 try{
 if(!r||typeof r.id!=='string'||!r.id||r.version!==PATTERN_VERSION||r.variantId!==PATTERN_PROTOCOL.id||r.consent!==true||!validPatternAdministration(r.administration)||!EFFORT.includes(r.effort)||!Number.isFinite(Date.parse(r.startedAt))||!Number.isFinite(Date.parse(r.recordedAt))||Date.parse(r.recordedAt)<Date.parse(r.startedAt)||!Array.isArray(r.blocks)||r.blocks.length!==2)return false;
 if(Object.hasOwn(r,'preTaskLink')&&!isPreTaskLink(r.preTaskLink))return false;
 if(new Set(r.blocks.map(b=>b.ruleId)).size!==2)return false;
 for(const b of r.blocks){
  if(!RULES.some(x=>x.id===b.ruleId)||!Array.isArray(b.examples)||b.examples.length!==4||!b.examples.every(e=>validPair(e.pair,EXAMPLE_SHAPES,[1,2,3])&&e.match===matches(b.ruleId,e.pair))||new Set(b.examples.map(e=>category(e.pair))).size!==4)return false;
  if(!validPatternChoice(b.identification?.response,'identify')||!elapsed(b.identification.elapsedMs)||!Array.isArray(b.application)||b.application.length!==6)return false;
  if(!b.application.every(a=>validPair(a.pair,NEW_SHAPES,[4,5,6])&&validPatternChoice(a.response,'apply')&&elapsed(a.elapsedMs))||new Set(b.application.map(a=>key(a.pair))).size!==6||b.application.filter(a=>matches(b.ruleId,a.pair)).length!==3)return false;
 }
 return true;
 }catch{return false}
}
export function loadPatternRecords(profile){
 const raw=profile?.patternRecords;if(!Array.isArray(raw))return [];
 const counts=new Map();for(const r of raw)if(typeof r?.id==='string')counts.set(r.id,(counts.get(r.id)||0)+1);
 return raw.filter(r=>counts.get(r?.id)===1&&isPatternRecord(r));
}
