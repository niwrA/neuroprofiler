/** Existing questionnaire protocol, independently readable by any presentation. */
import {questions,stats,contexts,contextQuestionStats,contextQuestionEnds,contextResponseOptions,contextScenes,contextIntakeFields} from '../data.js';
import {INSTRUMENT_VERSION,createObservation,scoreResponse} from '../domain/measurement.js';
import {createContextSession} from '../domain/context-model.js';
function intakeLabel(fieldId,contextIntake) {
  const field = contextIntakeFields.find(item => item.id === fieldId)
  return field?.options.find(option => option[0] === contextIntake[fieldId])?.[1]?.toLowerCase() || ''
}

export function contextSubject(contextId,contextIntake={}) {
  if (contextId === 'work') return `${intakeLabel('workType',contextIntake)} in a ${intakeLabel('workSetting',contextIntake)} setting`
  if (contextId === 'learning') return intakeLabel('learningType',contextIntake)
  if (contextId === 'home') return intakeLabel('living',contextIntake)
  if (contextId === 'friends') return intakeLabel('friendsPattern',contextIntake)
  if (contextId === 'partner') return intakeLabel('relationship',contextIntake)
  if (contextId === 'holiday') return 'time away from ordinary obligations'
  return 'ordinary life'
}

function contextPrompt(statId, context,contextIntake) {
  const prompts = {
    focus: `During ${contextSubject(context.id,contextIntake)}, when something needs sustained attention, what most often happens?`,
    switching: `During ${contextSubject(context.id,contextIntake)}, an interruption pulls you from an active task or conversation. How easily does the original thread return?`,
    starting: `In ${contextSubject(context.id,contextIntake)}, a necessary but unexciting activity is ready to begin. What is most typical?`,
    planning: `When something moderately complex must happen in ${contextSubject(context.id,contextIntake)}, how does a route usually form?`,
    sociability: `After an ordinary amount of contact in ${contextSubject(context.id,contextIntake)}, what is the effect on your usable social energy?`,
    expressing: `In ${contextSubject(context.id,contextIntake)}, something important needs to be communicated. How available are the words?`,
    directness: `When expectations are unclear in ${contextSubject(context.id,contextIntake)}, which communication style feels most workable?`,
    sensitivity: `During ${contextSubject(context.id,contextIntake)}, how present are background sounds, movement, light, atmosphere or other people’s signals?`,
    change: `A reasonable plan changes unexpectedly during ${contextSubject(context.id,contextIntake)}. What happens internally and practically?`,
    recovery: `After a demanding period in ${contextSubject(context.id,contextIntake)}, how quickly does usable capacity—not merely mental activity—return?`,
  }
  return prompts[statId] || `How does this usually appear during ${context.label.toLowerCase()}?`
}

const generalInstruction='Choose the scenario that has been most familiar during the last six months. If two fit, choose the one that happens without special effort or support.';
const contextInstruction='Choose what is most typical during the last six months—not what you can do on your best day.';
export function assessmentInstrument({contextId='self',contextIntake={}}={}){
 const context=contexts.find(c=>c.id===contextId);
 if(!context)throw RangeError('Unknown assessment setting');
 const general=contextId==='self';
 const items=(general?questions:contextQuestionStats.map(stat=>{
  const scene=contextScenes[contextId]?.[stat]||contextPrompt(stat,context,contextIntake);
  return {stat,text:(scene+' '+(contextQuestionEnds[stat]||'')).trim(),options:contextResponseOptions[stat]};
 })).map(q=>({id:q.stat,stat:q.stat,label:stats.find(s=>s.id===q.stat)?.label||q.stat,text:q.text,options:q.options.map(o=>({...o})),responseKind:'single_choice'}));
 return {id:general?'legacy.general':'legacy.context',version:INSTRUMENT_VERSION,contextId,contextLabel:general?'General self':context.label,referencePeriod:'six_months',instruction:general?generalInstruction:contextInstruction,settingDescription:general?null:contextSubject(contextId,contextIntake),items,measurementKind:'retrospective_self_report',evidence:'unvalidated_exploratory',administration:{timing:'untimed',modality:'verbal_scenarios',variant:'legacy_v0.1.0',presentationMayChange:['layout','font_size','spacing','contrast','keyboard_navigation'],comparability:'not_established'}};
}
export function validateAssessmentAnswer(instrument,itemId,value){
 const item=instrument.items.find(i=>i.id===itemId);
 if(!item||!item.options.some(o=>o.value===value))throw RangeError('Choose an actual response option');
 return value;
}
/** Prepare one complete atomic profile patch. No persistence or presentation. */
export function completeAssessment({profile,contextId='self',answers,conditions={},recordedAt,consent,administrationId,frozenInstrument}){
 if(consent!==true)throw Error('Explicit assessment completion confirmation required');
 if(!profile?.id)throw Error('No active local profile');
 if(typeof recordedAt!=='string'||!Number.isFinite(Date.parse(recordedAt)))throw TypeError('Recording timestamp required');
 if(!conditions||typeof conditions!=='object'||Array.isArray(conditions)||Object.keys(conditions).some(k=>!['context','state'].includes(k)))throw TypeError('Invalid assessment conditions');
 if(contextId==='self'&&Object.keys(conditions).length)throw TypeError('General instrument does not collect conditions');
 const instrument=frozenInstrument??assessmentInstrument({contextId,contextIntake:profile.contextIntake});
 if(instrument.contextId!==contextId)throw Error('Assessment instrument scope mismatch');
 if(administrationId!==undefined&&(typeof administrationId!=='string'||!administrationId||profile.assessmentAdministrations?.some(entry=>entry?.id===administrationId)))throw Error('Invalid or duplicate assessment administration ID');
 if(!answers||typeof answers!=='object'||Array.isArray(answers)||Object.keys(answers).length!==instrument.items.length)throw Error('Complete every assessment item');
 for(const item of instrument.items)validateAssessmentAnswer(instrument,item.id,answers[item.id]);
 const link=administrationId===undefined?{}:{administrationId};
 const observations=instrument.items.map(item=>({...createObservation({constructId:item.id,contextId,value:answers[item.id],recordedAt,instrumentVersion:instrument.version}),...link}));
 const scored=Object.fromEntries(observations.map(o=>[o.constructId,scoreResponse(o.value)]));
 const patch={observations:[...(profile.observations||[]),...observations]};
 if(administrationId!==undefined)patch.assessmentAdministrations=[...(profile.assessmentAdministrations||[]),{
  schemaVersion:1,id:administrationId,recordedAt,contextId,instrumentId:instrument.id,instrumentVersion:instrument.version,
  variantId:instrument.administration.variant,modality:instrument.administration.modality,timing:instrument.administration.timing,
  referencePeriod:instrument.referencePeriod,settingDescription:instrument.settingDescription,
 }];
 if(contextId==='self')return {...patch,answers:{...answers},scores:{...profile.scores,...scored},completed:true};
 return {...patch,contextAnswers:{...profile.contextAnswers,[contextId]:{...answers}},contextScores:{...profile.contextScores,[contextId]:scored},contextSessions:[...(profile.contextSessions||[]),{...createContextSession({contextId,recordedAt,context:conditions.context,state:conditions.state,instrumentVersion:instrument.version}),...link}],contextWeights:{...profile.contextWeights,[contextId]:profile.contextWeights?.[contextId]||1}};
}
