/** Versioned endocrine/lifespan context. No automatic stage, cycle-phase,
 * hormone concentration, disease or performance inference. */
import {inspectObservationHistory} from './observation-history.js';
export const ENDOCRINE_VERSION='endocrine-lifespan.1';
const options=rows=>Object.freeze(rows.map(([id,label])=>Object.freeze({id,label})));
export const STAGES=options([
 ['cycles','Experiencing menstrual cycles'],['perimenopause','Perimenopause / menopausal transition'],
 ['postmenopause','Postmenopause'],['pregnancy','Pregnancy'],['postpartum','Postpartum'],
 ['other','Another reproductive context'],['uncertain','Not sure'],['not_applicable','Not applicable'],['declined','Prefer not to answer']
]);
export const STAGE_SOURCES=options([['self_report','My own description'],['clinician_reported','As described to me by a clinician']]);
export const BLEEDING=options([['onset','Reported start of menstrual bleeding'],['bleeding','Menstrual bleeding, not a reported onset'],['spotting','Spotting / other bleeding'],['none','No bleeding reported on this date'],['uncertain','Not sure'],['declined','Prefer not to answer']]);
export const HORMONAL_CONTEXTS=options([['contraception','Hormonal contraception'],['menopausal_therapy','Menopausal hormone therapy'],['other_hormone_treatment','Other hormone-related treatment'],['none','No hormone-related treatment reported'],['uncertain','Not sure'],['declined','Prefer not to answer']]);
export const SYMPTOMS=options([['vasomotor','Hot flashes / night sweats'],['discomfort','Physical discomfort or pain'],['sleepDisruption','Disrupted sleep on the preceding night'],['cognitiveDifficulty','Experienced cognitive difficulty'],['moodChange','Experienced mood changes']]);
export const INTENSITIES=options([['none','None'],['mild','Mild'],['moderate','Moderate'],['high','High'],['very_high','Very high'],['uncertain','Not sure'],['declined','Prefer not to answer']]);
export const TIMESCALES=Object.freeze([
 {id:'fast',label:'Milliseconds to seconds',examples:['Synaptic transmission','Circuit activation','Response latency'],modelRole:'Fast state dynamics'},
 {id:'acute',label:'Seconds to minutes',examples:['Arousal and attentional regulation','Acute stress'],modelRole:'Rapidly changing state'},
 {id:'within-day',label:'Minutes to hours',examples:['Metabolic regulation','Pulsatile hormone release','Fatigue and recovery'],modelRole:'State and feedback'},
 {id:'daily',label:'Hours to days',examples:['Sleep homeostasis','Circadian regulation'],modelRole:'Recurring state'},
 {id:'recurring',label:'Days to weeks',examples:['Ovarian cycle where applicable','Sustained physiological demands'],modelRole:'Variable recurring state'},
 {id:'lifespan',label:'Months to years',examples:['Development and puberty','Pregnancy and postpartum transitions','Menopausal transition','Ageing and plasticity'],modelRole:'Evolving baseline and response characteristics'}
]);
const references=[
 {id:'straw',title:'STRAW+10: staging reproductive aging (2012)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC3340904/'},
 {id:'cycle-cognition',title:'Menstrual cycle effects on cognitive performance: meta-analysis (2025)',url:'https://pubmed.ncbi.nlm.nih.gov/40096188/'},
 {id:'menopause',title:'Cognitive, sleep and mood changes in the menopausal transition: review (2025)',url:'https://pubmed.ncbi.nlm.nih.gov/40403308/'},
 {id:'aging',title:'Hormones and Aging: Endocrine Society scientific statement (2023)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC11491666/'},
 {id:'thyroid',title:'Thyroid Hormones in Brain Development and Function (Endotext, 2025)',url:'https://www.ncbi.nlm.nih.gov/books/NBK285549/'},
 {id:'hpa',title:'Circadian rhythms and the HPA axis: A systems view (2021)',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC8900069/'}
];
export const AXES=Object.freeze([
 {id:'ovarian',label:'Ovarian / reproductive regulation',substrates:['Hypothalamic-pituitary-gonadal axis','Estradiol','Progesterone','Gonadotropins'],timeScales:['recurring','lifespan'],influences:['Cycle history','Pregnancy/postpartum','Menopausal transition','Hormonal interventions'],candidateFunctions:['Sleep and thermoregulation','Mood and experienced cognition','Neural plasticity'],sources:['straw','cycle-cognition','menopause','aging'],boundary:'No universal performance curve or inferred stage. Calendar data do not establish ovulation.'},
 {id:'androgen',label:'Androgen regulation',substrates:['Testosterone and related androgens','Gonadal and adrenal pathways'],timeScales:['daily','lifespan'],influences:['Development','Ageing','Health and endocrine interventions'],candidateFunctions:['Development and physiological regulation','Possible cognitive and affective influences'],sources:['aging'],boundary:'No assumed age-specific concentration or direction of cognitive change.'},
 {id:'thyroid',label:'Thyroid regulation',substrates:['TRH','TSH','T4','T3','Tissue-specific conversion'],timeScales:['within-day','lifespan'],influences:['Development','Health','Endocrine treatment'],candidateFunctions:['Brain development','Metabolic regulation','Energy and cognitive functioning'],sources:['thyroid','aging'],boundary:'Symptoms do not measure thyroid hormone levels or diagnose thyroid disease.'},
 {id:'adrenal',label:'Adrenal and stress regulation',substrates:['CRH','ACTH','Cortisol','Feedback regulation'],timeScales:['acute','within-day','daily','lifespan'],influences:['Circadian timing','Sleep/wake history','Stress and activity'],candidateFunctions:['Metabolism','Stress response','Cognitive and immune regulation'],sources:['hpa','aging'],boundary:'Experienced stress is not a cortisol measurement.'},
 {id:'growth',label:'Growth and metabolic endocrine regulation',substrates:['Growth hormone','IGF-1','Insulin-related regulation'],timeScales:['within-day','daily','lifespan'],influences:['Development','Nutrition','Sleep','Ageing'],candidateFunctions:['Growth and tissue regulation','Metabolic homeostasis'],sources:['aging'],boundary:'No personal endocrine parameter is estimated from age or behavior.'}
]);
const has=(opts,id)=>opts.some(o=>o.id===id);
const iso=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00.000Z'))&&new Date(s+'T00:00:00.000Z').toISOString().slice(0,10)===s;
const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
const allowed=(v,ks)=>object(v)&&Object.keys(v).every(k=>ks.includes(k));
export function endocrineDefinition(){return {version:ENDOCRINE_VERSION,status:'general_mechanistic_background_not_fitted',axes:AXES,timeScales:TIMESCALES,references,stages:STAGES,stageSources:STAGE_SOURCES,bleedingOptions:BLEEDING,hormonalContexts:HORMONAL_CONTEXTS,symptoms:SYMPTOMS,intensities:INTENSITIES,limits:['All observations are voluntary and independent of sex, gender or age labels.','Reproductive context is the person’s report or their transcription of a clinician’s description; not independently verified.','Reported onset dates are not a complete cycle history. Calendar differences are not estimated cycle lengths, ovulation dates, or hormone concentrations.','A missing observation does not establish an absent symptom or event.','No automatic performance adjustment, treatment recommendation, or clinical classification.','No personal endocrine parameter is estimated.']}}
export function createEndocrineRecord({id,recordedAt,observedDate,stage=null,bleeding=null,hormonalContext=null,symptoms={},consent}){
 if(typeof id!=='string'||!id||!iso(recordedAt)||!date(observedDate)||observedDate>new Date(Date.parse(recordedAt)+14*3600000).toISOString().slice(0,10)||consent!==true)throw Error('Provide a valid observed calendar date and explicit consent');
 if(stage!==null&&(!allowed(stage,['id','source'])||Object.keys(stage).length!==2||!has(STAGES,stage.id)||!has(STAGE_SOURCES,stage.source)))throw Error('Invalid reported reproductive context');
 if(bleeding!==null&&!has(BLEEDING,bleeding))throw Error('Invalid bleeding report');
 if(hormonalContext!==null&&!has(HORMONAL_CONTEXTS,hormonalContext))throw Error('Invalid reported hormonal context');
 if(!allowed(symptoms,SYMPTOMS.map(s=>s.id))||Object.values(symptoms).some(v=>!has(INTENSITIES,v)))throw Error('Invalid symptom report');
 const substantive=stage&&!['uncertain','not_applicable','declined'].includes(stage.id)||bleeding&&!['uncertain','declined'].includes(bleeding)||hormonalContext&&!['uncertain','declined'].includes(hormonalContext)||Object.values(symptoms).some(v=>!['uncertain','declined'].includes(v));
 if(!substantive)throw Error('Record at least one substantive observation');
 return {id,version:ENDOCRINE_VERSION,recordedAt,observedDate,stage:stage?{id:stage.id,source:stage.source}:null,bleeding,hormonalContext,symptoms:{...symptoms},consent:true};
}
export function isEndocrineRecord(r){try{if(r?.version!==ENDOCRINE_VERSION)return false;createEndocrineRecord(r);return true}catch{return false}}
const inspectRecords=raw=>inspectObservationHistory(raw,isEndocrineRecord,createEndocrineRecord);
export function loadEndocrineRecords(profile){return inspectRecords(profile?.endocrineRecords).records}
export function endocrineHistory(records){
 const inspected=inspectRecords(records),rows=inspected.records;
 const byDate=new Map();for(const r of rows.filter(r=>r.bleeding==='onset')){const ids=byDate.get(r.observedDate)||[];ids.push(r.id);byDate.set(r.observedDate,ids)}
 const onsets=[...byDate].sort(([a],[b])=>a.localeCompare(b)).map(([date,recordIds])=>({date,recordIds}));
 const intervals=onsets.slice(1).map((next,i)=>({from:onsets[i].date,to:next.date,days:(Date.parse(next.date)-Date.parse(onsets[i].date))/86400000,fromRecordIds:onsets[i].recordIds,toRecordIds:next.recordIds,status:'reported_date_gap_not_cycle_length'}));
 return {version:ENDOCRINE_VERSION,recordCount:rows.length,conflictingIds:inspected.conflictingIds,records:rows.reverse().sort((a,b)=>b.observedDate.localeCompare(a.observedDate)||b.recordedAt.localeCompare(a.recordedAt)),onsets,intervals,status:'descriptive_reported_history_only',causalClaim:false,setting:'not_assigned',limitations:['Onsets may be missing, duplicated or reported retrospectively. Intervals are calendar gaps between distinct reported dates, not confirmed menstrual cycles.','Reports are not propagated to intervening dates; no phase, ovulation, pregnancy or menopause inference.','No causal relationship to cognitive performance has been estimated.']};
}
