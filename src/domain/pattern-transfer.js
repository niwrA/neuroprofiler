import { RULES, ruleMatches } from './pattern-recognition.js';

export const PATTERN_TRANSFER_PROTOCOL = 'pattern-rule-lab.1';
export const transferPhases = Object.freeze(['discover', 'apply', 'transfer']);
const labels = Object.freeze({
  shape: ['Same symbol', 'Same direction'],
  quantity: ['Same number', 'Same distance'],
  both: ['Both symbol and number match', 'Both direction and distance match'],
  one: ['Exactly one of symbol and number matches', 'Exactly one of direction and distance matches'],
});
const surfaces = Object.freeze({
  models: { cues: ['circle','square','triangle'], amounts: [1,2,3] },
  cards: { cues: ['diamond','star','cross'], amounts: [2,3,4,5] },
  routes: { cues: ['up','right','down','left'], amounts: [1,2,3,4,5] },
});
const ruleIds = RULES.map(({id}) => id);
const categories = ['00','01','10','11'];
const binaryChoices = [{id:'match',label:'Matches'},{id:'nonmatch',label:'Does not match'},{id:'unsure',label:'Not sure'}];

export function patternTransferChoices(phase) {
  if (phase === 'discover') return [...ruleIds.map(id=>({id,label:labels[id][0]})),{id:'unsure',label:'Not sure'}];
  if (phase === 'apply' || phase === 'transfer') return binaryChoices.map(choice=>({...choice}));
  return [];
}

export function patternTransferRuleLabel(id, surface = 'cards') {
  if (!ruleIds.includes(id)) throw RangeError('Unknown rule');
  return labels[id][surface === 'routes' ? 1 : 0];
}

function validSeed(seed) {
  return Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff;
}
function makeRandom(seed) {
  return () => {
    seed=(seed+0x9e3779b9)>>>0;
    let x=seed;
    x=Math.imul(x^(x>>>16),0x85ebca6b);
    x=Math.imul(x^(x>>>13),0xc2b2ae35);
    return ((x^(x>>>16))>>>0)/0x100000000;
  };
}
function shuffle(values, random) {
  const shuffled=values.slice();
  for(let i=shuffled.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  return shuffled;
}
function drawCards(surface,random) {
  const {cues,amounts}=surfaces[surface];
  const pool=cues.flatMap(cue=>amounts.map(amount=>({cue,amount})));
  const pairs=pool.flatMap(left=>pool.map(right=>({surface,left,right})));
  const key=({left,right})=>String(Number(left.cue===right.cue))+String(Number(left.amount===right.amount));
  return shuffle(categories.map(category=>{
    const candidates=pairs.filter(p=>key(p)===category);
    return candidates[Math.floor(random()*candidates.length)];
  }),random);
}
function matches(rule, {left,right}) {
  return ruleMatches(rule,{left:{shape:left.cue,quantity:left.amount},right:{shape:right.cue,quantity:right.amount}});
}

export function createPatternTransferPlan(seed) {
  if(!validSeed(seed))throw RangeError('Invalid pattern run seed');
  const random=makeRandom(seed);
  const rule=ruleIds[Math.floor(random()*ruleIds.length)];
  return {
    protocol:PATTERN_TRANSFER_PROTOCOL, rule,
    examples:drawCards('models',random).map(pair=>({pair,match:matches(rule,pair)})),
    apply:drawCards('cards',random),
    transfer:drawCards('routes',random),
  };
}
export function validPatternTransferChoice(phase,choice) {
  return patternTransferChoices(phase).some(({id})=>id===choice);
}

const exactKeys=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const validAnswers=(values,length,phase)=>Array.isArray(values)&&values.length===length&&
  Object.keys(values).length===length&&Array.from(values).every(choice=>validPatternTransferChoice(phase,choice));
const count=(responses,expected)=>({
  correct:responses.filter((r,i)=>r===expected[i]).length,
  unsure:responses.filter(r=>r==='unsure').length,
  total:expected.length,
});
export function scorePatternTransfer(request) {
  if(!exactKeys(request,['seed','answers'])||!validSeed(request.seed)||
    !exactKeys(request.answers,transferPhases))throw TypeError('Invalid pattern run request');
  const {seed,answers}=request, plan=createPatternTransferPlan(seed);
  if(!validPatternTransferChoice('discover',answers.discover)||
    !validAnswers(answers.apply,plan.apply.length,'apply')||
    !validAnswers(answers.transfer,plan.transfer.length,'transfer'))throw RangeError('Incomplete or invalid answers');
  const expected=phase=>plan[phase].map(pair=>matches(plan.rule,pair)?'match':'nonmatch');
  return {protocol:plan.protocol,rule:plan.rule,
    discover:count([answers.discover],[plan.rule]),apply:count(answers.apply,expected('apply')),
    transfer:count(answers.transfer,expected('transfer'))};
}
