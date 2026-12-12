import {validateContractInput} from './record-commands.js';
const tips=[
 {id:'next-step',title:'Make the next step visible',text:'When a task feels large, try writing down just the next concrete action. See whether starting feels easier.'},
 {id:'compare',title:'Notice what changes',text:'Try doing a familiar activity at two different times of day. Notice how it feels without judging which version of you is better.'},
 {id:'external-memory',title:'Give your memory some support',text:'Before switching activities, write a short note about where you stopped. See whether returning to the task is easier.'}
];
const puzzles=[
 {id:'order',prompt:'Arrange three cards: red, green and blue. Green must be immediately before blue. Red cannot be first. What is the only possible order?',choices:[{id:'brg',label:'Blue, red, green'},{id:'gbr',label:'Green, blue, red'},{id:'bgr',label:'Blue, green, red'}],answer:'gbr',explanation:'Green must immediately precede blue; red cannot be first. The only possible order is green, blue, red.'},
 {id:'boxes',prompt:'Three boxes hold 2, 4 and 6 tokens, one amount per box. Box A has fewer than B. Box C has more than B. How many tokens are in B?',choices:[{id:'two',label:'2'},{id:'four',label:'4'},{id:'six',label:'6'}],answer:'four',explanation:'The amounts must increase from A to B to C: 2, 4, 6. B contains 4.'},
 {id:'sequence',prompt:'Start at 3 and alternate adding 2, then adding 4. The sequence begins 3, 5, 9, 11. What comes next?',choices:[{id:'thirteen',label:'13'},{id:'fifteen',label:'15'},{id:'sixteen',label:'16'}],answer:'fifteen',explanation:'The next operation is adding 4: 11 + 4 = 15.'}
];
const questions=[
 {id:'focus',title:'How can I get started when I keep getting distracted?',text:'Pick one small action and try it with notifications off for a short period. Afterwards, notice whether it was easier to begin.'},
 {id:'energy',title:'How can I plan around changes in my energy?',text:'Choose one familiar task and briefly note how it feels at different times of day. Use your observations to decide when you prefer doing it. A few observations do not establish a stable rhythm.'},
 {id:'memory',title:'How can I remember what I need to do?',text:'Try putting a short reminder where you will encounter it when you need it. Keep the strategy only if it helps.'},
 {id:'social',title:'How can I make social activities more manageable?',text:'Consider a low-pressure activity you already enjoy, with a duration and setting you can choose. Notice what felt rewarding or demanding. There is no ideal amount of social activity for everyone.'}
];
const str={type:'string',minLength:1};
const query=(id,label,properties={})=>({id,version:'1.0.0',kind:'query',label,description:label,input:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},output:{type:'object',description:'General authored recreational content, not a person-model estimate'},interaction:{sideEffects:false,requiresConfirmation:false},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:false},errors:['invalid_input']});
export const DAILY_OPERATIONS=Object.freeze([query('daily.catalog','Offer daily content'),query('daily.answer-puzzle','Review a recreational puzzle answer',{puzzleId:str,choiceId:str}),query('daily.question','Read a curated practical suggestion',{id:str})]);
export function executeDaily({capabilityId,input,clock}){
 const c=DAILY_OPERATIONS.find(x=>x.id===capabilityId);
 if(!c)throw Error('Unknown daily activity');
 validateContractInput(c,input);
 if(capabilityId==='daily.catalog'){
  const time=Date.parse(clock());if(!Number.isFinite(time))throw Error('Invalid activity clock');
  const day=new Date(time).toISOString().slice(0,10),index=Math.floor(time/86400000),pick=items=>items[((index%items.length)+items.length)%items.length];
  const {answer,explanation,...puzzle}=pick(puzzles);
  return structuredClone({day,tip:pick(tips),puzzle,questions:questions.map(q=>({id:q.id,label:q.title})),personalized:false});
 }
 if(capabilityId==='daily.answer-puzzle'){
  const p=puzzles.find(x=>x.id===input.puzzleId);
  if(!p||!p.choices.some(x=>x.id===input.choiceId))throw Error('Unknown puzzle or answer');
  return {correct:p.answer===input.choiceId,explanation:p.explanation};
 }
 const q=questions.find(x=>x.id===input.id);if(!q)throw Error('Unknown practical question');
 return {...q,personalized:false};
}
