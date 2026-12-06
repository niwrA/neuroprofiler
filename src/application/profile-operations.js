import {normalizeCollection,transitionProfiles} from './profile-lifecycle.js';
import {validateContractInput} from './record-commands.js';
import {legacyGroupScore} from '../domain/legacy-profile-projection.js';
import {groups,stats} from '../data.js';
const str={type:'string'},confirm={const:true};
const contract=(id,label,properties,kind='command')=>({id,version:'1.0.0',kind,label,description:label,input:{type:'object',additionalProperties:false,properties,required:Object.keys(properties)},output:{type:'object',description:'Local collection metadata after operation; no raw observations'},interaction:{sideEffects:kind==='command',requiresConfirmation:Object.hasOwn(properties,'confirmed')},authorization:{subject:'local_profile_collection'},privacy:{localOnly:true},errors:['invalid_input','storage_failed']});
export const PROFILE_OPERATIONS=Object.freeze([
 contract('profiles.list','List profiles on this device',{},'query'),
 contract('profiles.comparison','Read explicitly selected profile maps',{},'query'),
 contract('profiles.create','Create local profile',{name:str}),
 contract('profiles.switch','Switch active local profile',{id:str}),
 contract('profiles.rename','Rename active profile',{name:str}),
 contract('profiles.delete','Delete active profile',{confirmed:confirm}),
 contract('profiles.compare','Change compared profiles',{id:str}),
 contract('profiles.reset','Reset local collection',{name:str,confirmed:confirm}),
]);
export function executeProfileOperation({capabilityId,input,readCollection,commitCollection,newProfileId,clock}){
 const c=PROFILE_OPERATIONS.find(c=>c.id===capabilityId);validateContractInput(c,input);
 if(typeof readCollection!=='function')throw Error('Collection port unavailable');
 const state=normalizeCollection(readCollection());
 const type=capabilityId.split('.')[1];
 const view=s=>({activeProfileId:s.activeProfileId,compareProfileIds:s.compareProfileIds,profiles:s.profiles.map(({id,name,createdAt,updatedAt,completed})=>({id,name,createdAt,updatedAt,completed:Boolean(completed)}))});
 if(type==='list')return view(state);
 if(type==='comparison')return {profiles:state.profiles.filter(p=>state.compareProfileIds.includes(p.id)).slice(0,5).map(p=>({id:p.id,name:p.name,completed:Boolean(p.completed),scores:Object.fromEntries(stats.map(s=>[s.id,p.scores?.[s.id]??50])),groupScores:Object.fromEntries(groups.map(g=>[g.id,legacyGroupScore(p,g.id)]))})),evidence:'exploratory_legacy_codes_including_illustrative_values'};
 if(typeof commitCollection!=='function')throw Error('Collection persistence port unavailable');
 const next=transitionProfiles(state,{type,...input},{now:clock(),newId:['create','reset'].includes(type)?newProfileId():undefined});
 commitCollection(next,{type});
 return view(next);
}
