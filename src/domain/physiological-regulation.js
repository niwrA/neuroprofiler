/** Physiological regulation: population-level mechanisms, observed reports and
 * mathematical demonstrations are distinct. No individual biomarkers inferred. */
import {CONTEXT_IDS} from './facet-measurement.js';
import {inspectObservationHistory} from './observation-history.js';
export const PHYSIOLOGY_VERSION='physiological-regulation.1';
const ref=(id,title,url)=>({id,title,url});
export const REFERENCES=Object.freeze([
 ref('neuromodulation','Neuromodulatory Systems and Their Interactions (2017)','https://pmc.ncbi.nlm.nih.gov/articles/PMC5744617/'),
 ref('sleep','Sleep Modelling across Physiological Levels (2020)','https://pmc.ncbi.nlm.nih.gov/articles/PMC7509680/'),
 ref('sleep-neurobiology','Circadian Neurobiology and the Physiological Regulation of Sleep and Wakefulness (2019)','https://pmc.ncbi.nlm.nih.gov/articles/PMC6604835/'),
 ref('feeding','The physiological control of eating: signals, neurons, and networks (2022)','https://pmc.ncbi.nlm.nih.gov/articles/PMC8759974/'),
 ref('glycemia','Brain Defense of Glycemia in Health and Diabetes (2024)','https://pmc.ncbi.nlm.nih.gov/articles/PMC11579547/'),
 ref('hanger','Hangry in the field: an experience sampling study (2022)','https://pubmed.ncbi.nlm.nih.gov/35793289/'),
 ref('context','Feeling hangry? When hunger is conceptualized as emotion (2019)','https://pubmed.ncbi.nlm.nih.gov/29888934/'),
 ref('sleep-neuromodulation','Emerging Functions of Neuromodulation during Sleep (2024)','https://pmc.ncbi.nlm.nih.gov/articles/PMC11450531/')
]);
const system=(id,label,substrates,role,influences,observables,sources)=>({id,label,substrates,role,influences,observables,sources,status:'general_mechanistic_background_not_individual_estimate'});
export const SYSTEMS=Object.freeze([
 system('dopamine','Dopaminergic modulation',['Dopamine','D1-like / D2-like receptors','Corticostriatal and midbrain circuits'],'Reward learning, action selection, motivational vigor and plasticity; region- and receptor-dependent.',['Reward expectation','Learning history','Physiological state'],['Task initiation','Effort','Learning performance'],['neuromodulation','sleep-neuromodulation']),
 system('noradrenaline','Noradrenergic modulation',['Noradrenaline','Adrenergic receptors','Locus coeruleus projections'],'Arousal and state-dependent neural gain.',['Sleep/wake state','Salient events','Demand and uncertainty'],['Sleepiness','Attention','Experienced stress'],['neuromodulation','sleep-neuromodulation']),
 system('serotonin','Serotonergic modulation',['Serotonin','Multiple 5-HT receptor families','Raphe projections'],'Multiple receptor-dependent influences on affect, behavioral flexibility and learning.',['Internal state','Environmental signals','Learning'],['Affect','Behavioral choices'],['neuromodulation']),
 system('acetylcholine','Cholinergic modulation',['Acetylcholine','Nicotinic and muscarinic receptors'],'Sensory encoding, attention and plasticity; sleep-state-dependent activity.',['Sleep/wake state','Task demands'],['Attention','Recall performance'],['neuromodulation','sleep-neuromodulation']),
 system('excitation-inhibition','Excitation and inhibition',['Glutamate','GABA','Local and distributed circuits'],'Excitatory and inhibitory signaling, plasticity and network regulation. Not a single brain-wide ratio.',['Circuit architecture','Plasticity','Neuromodulation'],['No specific proxy in current instrument'],['neuromodulation','sleep-neurobiology']),
 system('sleep','Sleep and circadian regulation',['Homeostatic sleep pressure','Circadian pacemaker','Adenosine-related regulation','Orexin-associated wake stability'],'Interaction of sleep/wake history and circadian timing; sleep pressure is not an adenosine concentration.',['Prior sleep/wake history','Light','Circadian phase','Substances'],['Reported sleep duration','Time awake','Sleepiness'],['sleep','sleep-neurobiology','sleep-neuromodulation']),
 system('metabolic','Metabolic and appetite regulation',['Glucose homeostasis','Insulin','Ghrelin','Leptin','Hypothalamic and brainstem circuits'],'Integration of nutrients, peripheral signals, energy needs, food cues and learned reward.',['Food intake','Activity','Circadian timing','Hormonal signals'],['Hunger','Meal timing','Optional glucose measurement'],['feeding','glycemia','hanger','context']),
 system('autonomic','Autonomic and neuroendocrine regulation',['Sympathetic and parasympathetic pathways','HPA axis'],'Physiological response and recovery across interacting time scales.',['Activity','Sleep','Internal and external demands'],['Future direct observations; not measured by this protocol'],['feeding','sleep-neurobiology'])
]);
const labels=['None','Mild','Moderate','High','Very high'];
export const REPORT_OPTIONS=Object.freeze([...labels.map((label,i)=>({id:'level_'+(i+1),label})),{id:'uncertain',label:'Not sure'},{id:'declined',label:'Prefer not to answer'}]);
export const REPORT_FIELDS=Object.freeze([{id:'hunger',label:'Hunger'},{id:'irritability',label:'Irritability'},{id:'sleepiness',label:'Sleepiness'}]);
export const TIME_FIELDS=Object.freeze([{id:'sleepMinutes24h',label:'Estimated time asleep during previous 24 hours (minutes)',max:1440},{id:'awakeMinutes',label:'Estimated time since last awakening (minutes)',max:10080},{id:'mealMinutes',label:'Estimated time since last meal or snack (minutes)',max:10080},{id:'caffeineMinutes',label:'Estimated time since last caffeine intake (minutes)',max:10080}]);
export const GLUCOSE_SOURCES=Object.freeze(['fingerstick','cgm_interstitial','lab_blood','other_measured']);
const iso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v,allowed)=>object(v)&&Object.keys(v).every(k=>allowed.includes(k));
export function physiologyDefinition(){return {version:PHYSIOLOGY_VERSION,systems:SYSTEMS,references:REFERENCES,reportFields:REPORT_FIELDS,reportOptions:REPORT_OPTIONS,timeFields:TIME_FIELDS,glucoseSources:GLUCOSE_SOURCES,status:'biological_background_not_fitted',limits:['No neurotransmitter concentration, receptor sensitivity, glucose level or circadian phase inferred from self-report.','Hunger and irritability are separate experiences; neither measures blood glucose.','Reported sleep history is not sleep-stage measurement or a fitted circadian phase.','Learning, context and physiology interact; categories are explanatory layers, not independent causes.','Optional glucose is transcribed from an existing measurement, with source, unit and time; no clinical interpretation or target.']}}
export function createPhysiologyRecord({id,contextId,recordedAt,reports={},timing={},glucose=null,consent}){
 if(typeof id!=='string'||!id||!iso(recordedAt)||!CONTEXT_IDS.includes(contextId)||consent!==true)throw Error('Invalid recording scope, time or consent');
 if(!keys(reports,REPORT_FIELDS.map(f=>f.id))||Object.values(reports).some(v=>!REPORT_OPTIONS.some(o=>o.id===v)))throw Error('Invalid reported experience');
 if(!keys(timing,TIME_FIELDS.map(f=>f.id))||Object.entries(timing).some(([k,v])=>!Number.isInteger(v)||v<0||v>TIME_FIELDS.find(f=>f.id===k).max))throw Error('Invalid reported time interval');
 if(glucose!==null&&(!keys(glucose,['value','unit','source','measuredAt'])||Object.keys(glucose).length!==4||!Number.isFinite(glucose.value)||glucose.value<=0||!['mmol/L','mg/dL'].includes(glucose.unit)||!GLUCOSE_SOURCES.includes(glucose.source)||!iso(glucose.measuredAt)||glucose.measuredAt>recordedAt))throw Error('Provide an existing measured value, original unit, source and valid measurement time');
 if(!Object.keys(timing).length&&!Object.values(reports).some(v=>v.startsWith('level_'))&&glucose===null)throw Error('Record at least one substantive observation');
 return {id,version:PHYSIOLOGY_VERSION,contextId,recordedAt,reports:{...reports},timing:{...timing},glucose:glucose===null?null:{...glucose},consent:true};
}
export function isPhysiologyRecord(r){try{if(r?.version!==PHYSIOLOGY_VERSION)return false;createPhysiologyRecord(r);return true}catch{return false}}
const inspectRecords=raw=>inspectObservationHistory(raw,isPhysiologyRecord,createPhysiologyRecord);
export function loadPhysiologyRecords(profile){return inspectRecords(profile?.physiologyRecords).records}
export function physiologyHistory(records,{contextId='all'}={}){
 if(contextId!=='all'&&!CONTEXT_IDS.includes(contextId))throw Error('Unknown setting');
 const inspected=inspectRecords(records);
 const rows=inspected.records.filter(r=>contextId==='all'||r.contextId===contextId);
 const counts=Array.from({length:5},()=>Array(5).fill(0));
 let jointlyReported=0;
 for(const r of rows){const a=r.reports.hunger,b=r.reports.irritability;if(a?.startsWith('level_')&&b?.startsWith('level_')){counts[Number(a.slice(6))-1][Number(b.slice(6))-1]++;jointlyReported++}}
 return {version:PHYSIOLOGY_VERSION,contextId,recordCount:rows.length,conflictingIds:inspected.conflictingIds,jointlyReported,counts,labels,records:rows.slice().reverse().sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt)).map(createPhysiologyRecord),status:'descriptive_co_reports_only',causalClaim:false};
}
/** Normalized homeostatic Process S: bounded exponential rise during wake,
 * exponential decay during sleep. Parameters are explicitly illustrative. */
export function simulateSleepPressure({initial=0.25,wakeHours=16,sleepHours=8,wakeTau=18,sleepTau=4}={}){
 if(![initial,wakeHours,sleepHours,wakeTau,sleepTau].every(Number.isFinite)||initial<0||initial>1||wakeHours<0||wakeHours>48||sleepHours<0||sleepHours>24||wakeTau<=0||wakeTau>100||sleepTau<=0||sleepTau>100)throw Error('Invalid illustrative model parameters');
 const points=[{hour:0,pressure:initial,state:'wake'}];
 const peak=1-(1-initial)*Math.exp(-wakeHours/wakeTau);
 const add=(hours,start,offset,tau,state)=>{for(let t=0.25;t<hours;t+=0.25)points.push({hour:offset+t,pressure:state==='wake'?1-(1-start)*Math.exp(-t/tau):start*Math.exp(-t/tau),state});if(hours>0)points.push({hour:offset+hours,pressure:state==='wake'?peak:start*Math.exp(-hours/tau),state})};
 add(wakeHours,initial,0,wakeTau,'wake');add(sleepHours,peak,wakeHours,sleepTau,'sleep');
 return {version:PHYSIOLOGY_VERSION,parameters:{initial,wakeHours,sleepHours,wakeTau,sleepTau},points,peak,final:peak*Math.exp(-sleepHours/sleepTau),status:'illustrative_not_personalized',limits:['Process S only; circadian phase and sleep stages are not modelled.','Dimensionless assumed parameters, not a measured physiological concentration.','No sleep schedule, clinical recommendation or personal prediction.']};
}
