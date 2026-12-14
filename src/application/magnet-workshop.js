import {validateContractInput} from './record-commands.js';
import {MAX_INPUTS,listMagnetLevels,replayMagnetLevel} from '../domain/magnet-workshop.js';
const description='Recreational puzzle only; no profile access, write, or assessment result.';
const query=(id,label,properties,output)=>({id,label,version:'1.0.0',description,kind:'query',
 input:{type:'object',properties,required:Object.keys(properties),additionalProperties:false},output:{type:'object',description:output},
 interaction:{sideEffects:false,requiresConfirmation:false},authorization:{subject:'active_local_profile'},privacy:{localOnly:true,sensitive:false},errors:['invalid_input']});
export const MAGNET_OPERATIONS=Object.freeze([
 query('game.magnet-workshop.levels','List Magnet Workshop puzzles',{},'Ruleset, move limit, and ordered original level descriptors.'),
 query('game.magnet-workshop.replay','Replay a Magnet Workshop puzzle',{levelId:{type:'string',maxLength:40},inputs:{type:'array',maxItems:MAX_INPUTS,items:{type:'string',enum:['north','east','south','west']}}},'Exact board state and last move outcome for the named level and supplied input history.')
]);
export function executeMagnet({capabilityId,input}){
 const contract=MAGNET_OPERATIONS.find(c=>c.id===capabilityId);
 if(!contract)throw RangeError('Unknown Magnet Workshop operation.');
 validateContractInput(contract,input);
 return capabilityId==='game.magnet-workshop.levels'?listMagnetLevels():replayMagnetLevel(input.levelId,input.inputs);
}
