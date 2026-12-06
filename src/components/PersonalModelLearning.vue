<script setup>
import { ref,computed,watch } from 'vue'
import { LEARNING_POLICY,LEARNING_MODELS,evaluatePersonalModels,personalLearningDefinition } from '../domain/personal-model-learning.js'
const props=defineProps({moments:{type:Array,required:true},relationId:{type:String,required:true},contextId:{type:String,required:true}})
const result=ref(null)
const error=ref('')
const caseIndex=ref(0)
const selectedCase=computed(()=>result.value?.cases[caseIndex.value]??null)
watch(()=>[props.moments,props.relationId,props.contextId],()=>{result.value=null;error.value='';caseIndex.value=0},{deep:true})
const formatScore=value=>Number(value).toFixed(3)
const formatPercent=value=>(value*100).toFixed(1)+'%'
const time=value=>new Date(value).toLocaleString()
function compare(){
  result.value=null;error.value='';caseIndex.value=0
  try{result.value=evaluatePersonalModels(props.moments,{relationId:props.relationId,contextId:props.contextId})}
  catch(e){error.value=e instanceof Error?e.message:'Could not evaluate models'}
}
function exportDefinition(){
 const blob=new Blob([JSON.stringify(personalLearningDefinition(),null,2)],{type:'application/json'})
 const url=URL.createObjectURL(blob)
 const link=document.createElement('a');link.href=url
 link.download='neuroprofiler-personal-model-learning-v11-DRAFT.json'
 link.click();URL.revokeObjectURL(url)
}
</script>
<template>
 <section class="research-alternative learning-panel" aria-label="Personal model learning">
   <p class="eyebrow">Personal model learning · exploratory retrospective comparison</p>
   <h2>Do more detailed models describe later reports better?</h2>
   <p>Five predefined models learn from earlier recorded days and are compared on later days, using exactly the same eligible pairs. The goal is to investigate predictive usefulness, not to find a diagnosis, assign a type or infer what causes your experiences.</p>
   <p>Current research question and setting are inherited from the candidate relationship above. Results are derived locally, never saved as personal model parameters.</p>
   <details><summary>Models being compared</summary>
     <ul><li v-for="model in LEARNING_MODELS" :key="model.id"><b>{{ model.label }}</b> — {{ model.description }}</li></ul>
   </details>
   <button class="primary" @click="compare">Compare models on recorded data</button>
   <p v-if="error" role="alert">{{ error }}</p>
   <template v-if="result">
     <h3>{{ result.relationTitle }}</h3>
     <p>Training: {{ result.trainingPairs }} pairs across {{ result.trainingDays }} UTC days. Evaluation: {{ result.evaluationPairs }} pairs across {{ result.evaluationDays }} UTC days. First held-out day: {{ result.cutoffDay || 'not available' }}.</p>
     <ul class="learning-checks"><li v-for="check in result.checks" :key="check.id">{{ check.id.replaceAll('_',' ') }}: {{ check.actual }} / {{ check.minimum }} minimum — {{ check.met ? 'met' : 'not yet met' }}</li></ul>
     <p v-if="result.status==='insufficient_coverage'"><b>Not enough comparable observations for this pilot.</b> No model scores or forecasts are shown. These minima are engineering choices, not validated sample-size requirements; there is no obligation to collect more data.</p>
     <template v-else>
       <p>Normalized ranked probability score (0–1) compares the predicted distribution with the observed ordered category; lower is better. These are exploratory retrospective scores, not calibration or clinical accuracy measures.</p>
       <div class="learning-table-wrap"><table class="learning-table">
         <caption>Same later observations for all models</caption>
         <thead><tr><th scope="col">Model</th><th scope="col">Mean RPS per pair</th><th scope="col">Mean RPS per day</th><th scope="col">Observed daily range</th><th scope="col">Exact training support</th></tr></thead>
         <tbody><tr v-for="model in result.models" :key="model.id"><th scope="row">{{ model.label }}</th><td>{{ formatScore(model.meanScore) }}</td><td>{{ formatScore(model.meanDailyScore) }}</td><td>{{ formatScore(model.dayScoreRange[0]) }}–{{ formatScore(model.dayScoreRange[1]) }}</td><td v-if="model.exactTrainingSupport">{{ model.exactTrainingSupport.min }}–{{ model.exactTrainingSupport.max }}; {{ model.exactTrainingSupport.zeroSupport }} test pairs with no exact training match</td><td v-else>Not fitted</td></tr></tbody>
       </table></div>
       <p>Daily ranges are observed variability, not confidence intervals. Fixed shrinkage backs off to simpler models if the relevant combination is rare. No model is automatically selected.</p>
       <details><summary>Inspect probability distributions on a held-out pair</summary>
         <label for="learning-case-select">Held-out pair</label>
         <select id="learning-case-select" v-model="caseIndex"><option v-for="(entry,index) in result.cases" :key="entry.startId+'-'+entry.endId" :value="index">{{ time(entry.startAt) }} → {{ time(entry.endAt) }}</option></select>
         <template v-if="selectedCase">
           <p>Starting category: {{ result.outcomeLabels[selectedCase.initial-1] }}. Actual later category: {{ result.outcomeLabels[selectedCase.outcome-1] }}. Interval: {{ selectedCase.elapsedMinutes }} minutes. All model probabilities were learned from earlier days only.</p>
           <div class="learning-table-wrap"><table class="learning-table">
             <caption>Probabilities of the later recorded category, not physiological probabilities</caption>
             <thead><tr><th scope="col">Model</th><th v-for="label in result.outcomeLabels" :key="label" scope="col">{{ label }}</th><th scope="col">RPS</th></tr></thead>
             <tbody><tr v-for="model in selectedCase.models" :key="model.id"><th scope="row">{{ LEARNING_MODELS.find(item=>item.id===model.id)?.label }}</th><td v-for="(p,i) in model.probabilities" :key="i">{{ formatPercent(p) }}</td><td>{{ formatScore(model.score) }}</td></tr></tbody>
           </table></div>
           <details><summary>Source check-in identifiers</summary><p class="learning-id">{{ selectedCase.startId }} → {{ selectedCase.endId }}</p></details>
         </template>
       </details>
     </template>
     <details><summary>Eligibility and exclusions</summary>
       <p>Whole UTC days are separated before response exclusions. Cross-day pairs are omitted. Only the complete-log pairing policy from v10 is used; filtering cannot bridge records.</p>
       <ul><li v-for="(count,reason) in result.quality" :key="reason">{{ reason }}: {{ count }}</li></ul>
       <ul><li v-for="(count,reason) in result.episodeExcluded" :key="reason">{{ reason }}: {{ count }}</li></ul>
       <ul><li v-for="(count,reason) in result.excluded" :key="reason">{{ reason }}: {{ count }}</li></ul>
     </details>
     <details><summary>What the comparison cannot establish</summary><ul><li v-for="limit in result.limitations" :key="limit">{{ limit }}</li></ul></details>
   </template>
   <p><small>{{ LEARNING_POLICY.warning }} No live prediction, causal estimate, confidence interval or automatic intervention is generated.</small></p>
   <button class="secondary" @click="exportDefinition">Export learning method (no personal data)</button>
 </section>
</template>
<style scoped>
.learning-panel{margin-top:1rem}
.learning-panel .primary,.learning-panel .secondary{margin:.5rem 0}
.learning-panel details{margin:.75rem 0}
.learning-panel select{display:block;width:100%;margin:.3rem 0 .75rem;padding:.65rem;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.5rem;font:inherit}
.learning-panel select option{color:CanvasText;background:Canvas}
.learning-table-wrap{max-width:100%;overflow-x:auto;margin:.75rem 0}
.learning-table{border-collapse:collapse;width:100%;font-size:.85em}
.learning-table caption{text-align:left;margin-bottom:.5rem}
.learning-table th,.learning-table td{border:1px solid currentColor;padding:.45rem;vertical-align:top}
.learning-table td{text-align:center}
.learning-id{overflow-wrap:anywhere}
</style>
