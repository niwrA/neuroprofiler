import {
  createPatternTransferPlan, patternTransferChoices, patternTransferRuleLabel,
  scorePatternTransfer, validPatternTransferChoice,
} from '../domain/pattern-transfer.js';
import { newAssessmentId, validateContractInput } from './record-commands.js';

const prefix='game.pattern-transfer.';
const token={type:'string'};
const op=(name,label,description,kind,properties)=>({
  id:prefix+name,version:'1.0.0',kind,label,description,
  input:{type:'object',properties,required:Object.keys(properties),additionalProperties:false},
  output:{type:'object',description:kind==='query'?'Separate task-specific phase counts.':'Current in-memory run stage.'},
  authorization:{subject:'active_local_profile'},
  interaction:{sideEffects:kind==='command',requiresConfirmation:!!properties.confirmed},
  privacy:{localOnly:true,sensitive:true},
  errors:['invalid_input','session_not_found','stale_action','out_of_sequence'],
});
export const PATTERN_TRANSFER_OPERATIONS=Object.freeze([
  op('start','Start Pattern Rule Lab','Create a fresh untimed run in memory. Do not retain the run.','command',{confirmed:{const:true}}),
  op('answer','Submit Pattern Rule Lab answer','Commit one choice before moving on. Deliver results only after the final answer.','command',{token,response:{type:'string'}}),
  op('continue','Continue to the next part','Acknowledge the instruction or surface change before showing fresh items.','command',{token}),
  op('cancel','Discard Pattern Rule Lab run','Discard the current in-memory run without a score or profile write.','command',{token,confirmed:{const:true}}),
  op('score','Score a complete Pattern Rule Lab run','Replay a validated seed and all submitted choices, without writing or inferring ability.','query',{request:{type:'object'}}),
]);
const phaseLabels={discover:'Find the rule',instruction:'Read the rule',apply:'Use the rule',transition:'Try a different version',transfer:'Recognize the relation again',complete:'Round results'};

export function createPatternTransferController({random=Math.random,newId=newAssessmentId}={}) {
  let run=null;
  const tokenFor=()=>run.id+':'+run.step;
  function view(){
    const {plan,phase,index}=run;
    const value={protocol:plan.protocol,phase,title:phaseLabels[phase],token:tokenFor()};
    if(phase==='discover')return {...value,examples:structuredClone(plan.examples),choices:patternTransferChoices(phase)};
    if(phase==='instruction'||phase==='apply')value.ruleLabel=patternTransferRuleLabel(plan.rule);
    if(phase==='apply'||phase==='transfer')return {...value,question:index+1,total:plan[phase].length,
      pair:structuredClone(plan[phase][index]),choices:patternTransferChoices(phase)};
    if(phase==='complete')return {...value,summary:scorePatternTransfer({seed:run.seed,answers:run.answers}),
      ruleLabel:patternTransferRuleLabel(plan.rule),routeRuleLabel:patternTransferRuleLabel(plan.rule,'routes')};
    return value;
  }

  function execute(profileId,capabilityId,input={}){
    const contract=PATTERN_TRANSFER_OPERATIONS.find(op=>op.id===capabilityId);
    if(!contract)throw RangeError('Unknown Pattern Rule Lab operation');
    validateContractInput(contract,input);
    if(!profileId)throw Error('No active local profile');
    if(run&&run.profileId!==profileId)run=null;
    const action=capabilityId.slice(prefix.length);
    if(action==='score')return scorePatternTransfer(input.request);
    if(action==='start'){
      if(run)throw Error('End the current run first');
      const value=random();
      if(!Number.isFinite(value)||value<0||value>=1)throw Error('Invalid random source');
      const seed=Math.floor(value*0x100000000);
      const plan=createPatternTransferPlan(seed);
      run={profileId,id:newId(),seed,plan,step:0,index:0,phase:'discover',answers:{discover:null,apply:[],transfer:[]}};
      return view();
    }
    if(!run)throw Error('Run unavailable');
    if(input.token!==tokenFor())throw Error('Stale action');
    if(action==='cancel'){run=null;return {cancelled:true}}
    if(action==='continue'){
      if(run.phase==='instruction')run.phase='apply';
      else if(run.phase==='transition')run.phase='transfer';
      else throw Error('Not ready to continue');
    }else if(action==='answer'){
      const {phase,plan,answers}=run;
      if(!validPatternTransferChoice(phase,input.response))throw Error('Invalid response for this stage');
      if(phase==='discover'){answers.discover=input.response;run.phase='instruction'}
      else {
        answers[phase].push(input.response);
        run.index++;
        if(run.index===plan[phase].length){run.index=0;run.phase=phase==='apply'?'transition':'complete'}
      }
    }
    run.step++;
    return view();
  }
  return {execute,hasActive:()=>run!==null&&run.phase!=='complete',invalidate:()=>{run=null}};
}
