<script setup>
import ParticipantSectionNav from './ParticipantSectionNav.vue'
import {BIOLOGY_SECTIONS} from '../experience/section-navigation.js'
const section=ref('record')
import {computed,ref,reactive} from 'vue'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const catalog=props.execute('endocrine.catalog')
const history=computed(()=>{props.revision;return props.execute('endocrine.history')})
const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const empty=()=>({observedDate:localDate(),stage:'',stageSource:'',bleeding:'',hormonalContext:'',symptoms:{}})
const draft=reactive(empty()),error=ref(''),notice=ref('')
const label=(options,id)=>options.find(o=>o.id===id)?.label||'Not reported'
function save(){
 error.value='';notice.value=''
 try{props.execute('endocrine.record',{observedDate:draft.observedDate,stage:draft.stage?{id:draft.stage,source:draft.stageSource}:null,bleeding:draft.bleeding||null,hormonalContext:draft.hormonalContext||null,symptoms:Object.fromEntries(Object.entries(draft.symptoms).filter(([,v])=>v)),consent:true});Object.assign(draft,empty());notice.value='Hormonal context saved locally.'}
 catch(e){error.value=e.message}
}
function remove(id){if(!window.confirm('Delete this hormonal context observation?'))return;error.value='';try{props.execute('endocrine.delete',{id,confirmed:true})}catch(e){error.value=e.message}}
function exportDefinition(){downloadJson(props.execute('export.definition',{definitionId:'endocrine'}),'neuroprofiler-endocrine-lifespan-v1.json')}
</script>
<template>
 <section class="workspace-view physiology-view" aria-label="Hormonal and lifespan context">
  <header class="page-intro"><p class="eyebrow">Physiological regulation · optional</p><h1>Hormones and changing baselines</h1><p>Hormonal regulation varies across time and between people. This is a private, optional dated log, not a menstrual tracker, clinical classification or performance prediction. Nothing is inferred from your age, sex or gender.</p></header>
  <ParticipantSectionNav :items="BIOLOGY_SECTIONS" v-model="section" label="Observation details" />
  <form v-show="section==='record'" class="dashboard-widget physiology-form" @submit.prevent="save">
   <h2>Record hormonal context</h2><p>Choose only what applies to you on the observed date. You may leave fields blank; do not make assumptions about hormone concentrations or change your treatment for this log.</p>
   <label for="endo-date">Observed local calendar date</label><input id="endo-date" v-model="draft.observedDate" type="date" :max="localDate()" required />
   <fieldset><legend>Reproductive context (optional)</legend><div class="physiology-fields">
    <div><label for="endo-stage">Reported reproductive context</label><select id="endo-stage" v-model="draft.stage"><option value="">Not reported</option><option v-for="o in catalog.stages" :key="o.id" :value="o.id">{{ o.label }}</option></select></div>
    <div v-if="draft.stage"><label for="endo-stage-source">Source of description</label><select id="endo-stage-source" v-model="draft.stageSource" required><option disabled value="">Choose source</option><option v-for="o in catalog.stageSources" :key="o.id" :value="o.id">{{ o.label }}</option></select></div>
    <div><label for="endo-bleeding">Bleeding observation</label><select id="endo-bleeding" v-model="draft.bleeding"><option value="">Not reported</option><option v-for="o in catalog.bleedingOptions" :key="o.id" :value="o.id">{{ o.label }}</option></select></div>
    <div><label for="endo-treatment">One relevant hormone-related context</label><select id="endo-treatment" v-model="draft.hormonalContext"><option value="">Not reported</option><option v-for="o in catalog.hormonalContexts" :key="o.id" :value="o.id">{{ o.label }}</option></select></div>
   </div><p class="widget-meta">Selecting a context does not imply other contexts are absent. A report of a stage is not verified by the application.</p></fieldset>
   <fieldset><legend>Experienced symptoms on that date (optional)</legend><div class="physiology-fields"><div v-for="f in catalog.symptoms" :key="f.id"><label :for="'endo-'+f.id">{{ f.label }}</label><select :id="'endo-'+f.id" v-model="draft.symptoms[f.id]"><option value="">Not reported</option><option v-for="o in catalog.intensities" :key="o.id" :value="o.id">{{ o.label }}</option></select></div></div></fieldset>
   <p>Saving stores this sensitive information locally in your active profile. It is not assigned to a real-life setting. No automatic clinical or cognitive interpretation.</p><button type="submit" class="primary">Save hormonal context</button><p v-if="error" role="alert">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
  </form>
  <section v-show="section==='history'" class="dashboard-widget"><h2>Reported history</h2><p>{{ history.recordCount }} dated observations · {{ history.onsets.length }} distinct reported menstrual bleeding onset dates. Intervening dates are not inferred.</p>
   <details v-if="history.intervals.length"><summary>Calendar gaps between reported onset dates</summary><ul><li v-for="gap in history.intervals" :key="gap.from+'-'+gap.to">{{ gap.from }} → {{ gap.to }} · {{ gap.days }} days</li></ul><p>These are gaps in the reported history, not confirmed cycle lengths. Missing onsets may make them longer than actual cycles.</p></details>
   <p v-if="history.conflictingIds" class="widget-meta">{{ history.conflictingIds }} conflicting observation IDs in the local history were excluded from these summaries. The original copies are retained in the private raw export.</p>
   <details><summary>Saved hormonal context observations ({{ history.recordCount }})</summary><article v-for="r in history.records" :key="r.id" class="widget-entry"><h3>{{ r.observedDate }}</h3><p class="widget-meta">Reported {{ new Date(r.recordedAt).toLocaleString() }}</p><dl class="overview-responses"><div><dt>Reproductive context</dt><dd>{{ label(catalog.stages,r.stage?.id) }}<small v-if="r.stage"> · {{ label(catalog.stageSources,r.stage.source) }}</small></dd></div><div><dt>Bleeding</dt><dd>{{ label(catalog.bleedingOptions,r.bleeding) }}</dd></div><div><dt>Hormone-related context</dt><dd>{{ label(catalog.hormonalContexts,r.hormonalContext) }}</dd></div><div v-for="f in catalog.symptoms" :key="f.id"><dt>{{ f.label }}</dt><dd>{{ label(catalog.intensities,r.symptoms[f.id]) }}</dd></div></dl><button class="text-button" @click="remove(r.id)">Delete observation</button></article></details>
   <ul><li v-for="l in history.limitations" :key="l">{{ l }}</li></ul>
  </section>
  <section v-show="section==='learn'" class="dashboard-widget"><h2>Biological timescales</h2><p>Different processes change at different rates. Long-term biological baselines and responsiveness can evolve; no age-specific personal trajectory is assumed.</p><dl class="overview-responses"><div v-for="t in catalog.timeScales" :key="t.id"><dt>{{ t.label }}<small>{{ t.modelRole }}</small></dt><dd>{{ t.examples.join(' · ') }}</dd></div></dl></section>
  <section v-show="section==='learn'" class="dashboard-widget"><h2>Endocrine axes</h2><p>Population-level mechanisms and possible influences, not personalized estimates.</p><details v-for="axis in catalog.axes" :key="axis.id"><summary>{{ axis.label }}</summary><dl class="overview-responses"><div><dt>Substrates</dt><dd>{{ axis.substrates.join(', ') }}</dd></div><div><dt>Potential influences</dt><dd>{{ axis.influences.join(', ') }}</dd></div><div><dt>Candidate functions</dt><dd>{{ axis.candidateFunctions.join(', ') }}</dd></div><div><dt>Timescales</dt><dd>{{ axis.timeScales.map(id=>catalog.timeScales.find(t=>t.id===id).label).join(', ') }}</dd></div></dl><p>{{ axis.boundary }}</p><p v-for="id in axis.sources" :key="id"><a :href="catalog.references.find(r=>r.id===id).url" target="_blank" rel="noopener noreferrer">{{ catalog.references.find(r=>r.id===id).title }}</a></p></details><button class="secondary" @click="exportDefinition">Export endocrine model definition</button></section>
 </section>
</template>
