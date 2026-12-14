<script setup>
import ParticipantSectionNav from './ParticipantSectionNav.vue'
import {BIOLOGY_SECTIONS} from '../experience/section-navigation.js'
const section=ref('record')
import {computed,ref,reactive} from 'vue'
import {contexts} from '../data.js'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const catalog=props.execute('physiology.catalog')
const setting=ref('all'),history=computed(()=>{props.revision;return props.execute('physiology.history',{contextId:setting.value})})
const draft=reactive({contextId:catalog.contexts.find(c=>c.id==='self')?.id||catalog.contexts[0]?.id,reports:{},timing:{},glucoseEnabled:false,glucoseValue:'',glucoseUnit:'mmol/L',glucoseSource:'',measuredAt:''})
const error=ref(''),notice=ref('')
const parameters=reactive({initial:0.25,wakeHours:16,sleepHours:8,wakeTau:18,sleepTau:4})
const simulation=computed(()=>props.execute('physiology.simulate-sleep',{...parameters}))
const plot=computed(()=>{const data=simulation.value.points,end=Math.max(1,parameters.wakeHours+parameters.sleepHours);return data.map((p,i)=>(i?'L':'M')+(36+280*p.hour/end).toFixed(2)+' '+(140-120*p.pressure).toFixed(2)).join(' ')})
const label=id=>contexts.find(c=>c.id===id)?.label||id
const response=id=>catalog.reportOptions.find(o=>o.id===id)?.label||'Not reported'
const stamp=x=>new Date(x).toLocaleString()
function save(){
 error.value='';notice.value=''
 try{
  const reports=Object.fromEntries(Object.entries(draft.reports).filter(([,v])=>v))
  const timing=Object.fromEntries(Object.entries(draft.timing).filter(([,v])=>v!==''&&v!==null&&v!==undefined).map(([k,v])=>[k,Number(v)]))
  const glucose=draft.glucoseEnabled?{value:Number(draft.glucoseValue),unit:draft.glucoseUnit,source:draft.glucoseSource,measuredAt:new Date(draft.measuredAt).toISOString()}:null
  props.execute('physiology.record',{contextId:draft.contextId,reports,timing,glucose,consent:true})
  Object.assign(draft,{reports:{},timing:{},glucoseEnabled:false,glucoseValue:'',glucoseSource:'',measuredAt:''});notice.value='Physiological observation saved locally.'
 }catch(e){error.value=e.message}
}
function remove(id){if(!window.confirm('Delete this physiological observation?'))return;try{props.execute('physiology.delete',{id,confirmed:true});error.value=''}catch(e){error.value=e.message}}
function exportDefinition(){downloadJson(props.execute('export.definition',{definitionId:'physiology'}),'neuroprofiler-physiology-definition-v1.json')}
</script>
<template>
 <section class="workspace-view physiology-view" aria-label="Physiological regulation">
  <header class="page-intro"><p class="eyebrow">Biological regulation · exploratory</p><h1>Body, brain and experience</h1><p>Sleep, appetite, metabolism and neural regulation interact with learned strategies and circumstances. Record only what interests you. Reports and actual measurements remain distinct from proposed biological mechanisms.</p></header>
  <ParticipantSectionNav :items="BIOLOGY_SECTIONS" v-model="section" label="Observation details" />
  <form v-show="section==='record'" class="dashboard-widget physiology-form" @submit.prevent="save">
   <h2>Record current physiological context</h2><p>Report your experience now, with optional estimated recent history. No need to change your sleep, diet or activities to collect data.</p>
   <label for="physiology-context">Setting</label><select id="physiology-context" v-model="draft.contextId"><option v-for="c in catalog.contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select>
   <fieldset><legend>Current experience (all optional)</legend><div class="physiology-fields"><div v-for="f in catalog.reportFields" :key="f.id"><label :for="'phys-report-'+f.id">{{ f.label }}</label><select :id="'phys-report-'+f.id" v-model="draft.reports[f.id]"><option value="">Not reported</option><option v-for="o in catalog.reportOptions" :key="o.id" :value="o.id">{{ o.label }}</option></select></div></div></fieldset>
   <fieldset><legend>Estimated recent history (minutes, optional)</legend><div class="physiology-fields"><div v-for="f in catalog.timeFields" :key="f.id"><label :for="'phys-time-'+f.id">{{ f.label }}</label><input :id="'phys-time-'+f.id" v-model="draft.timing[f.id]" type="number" min="0" :max="f.max" step="1" placeholder="Not reported" /></div></div><p class="widget-meta">Estimates are not device measurements. Leave blank when unknown.</p></fieldset>
   <details><summary>Optional existing glucose measurement</summary><p>Only transcribe a value you already have. No measurement is required or suggested; this is not a glucose monitor or clinical interpretation tool.</p><label><input v-model="draft.glucoseEnabled" type="checkbox" /> Include an existing measured value</label><div v-if="draft.glucoseEnabled" class="physiology-fields"><label>Measured value<input v-model="draft.glucoseValue" type="number" min="0.01" step="any" required /></label><label>Original unit<select v-model="draft.glucoseUnit"><option>mmol/L</option><option>mg/dL</option></select></label><label>Measurement source<select v-model="draft.glucoseSource" required><option disabled value="">Choose source</option><option v-for="source in catalog.glucoseSources" :key="source" :value="source">{{ source.replaceAll('_',' ') }}</option></select></label><label>Measurement time (local)<input v-model="draft.measuredAt" type="datetime-local" required /></label></div></details>
   <p>Saving stores this observation locally. No neurotransmitter level, glucose estimate or clinical target is calculated.</p><button class="primary" type="submit">Save physiological observation</button><p v-if="error" role="alert">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
  </form>
  <section v-show="section==='history'" class="dashboard-widget"><h2>Hunger and irritability</h2><p>These are separate experiences. A co-report is not a glucose measurement or a causal finding.</p><label for="physiology-history-setting">Filter observations by setting</label><select id="physiology-history-setting" v-model="setting"><option value="all">All settings (pooled counts)</option><option v-for="c in contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select><p>{{ history.jointlyReported }} of {{ history.recordCount }} observations contain both ordinal reports.</p>
   <div class="physiology-table-scroll" tabindex="0" role="region" aria-label="Hunger and irritability co-report counts"><table class="physiology-table"><caption>Counts of same-observation reports</caption><thead><tr><th scope="col">Hunger ↓ / Irritability →</th><th v-for="l in history.labels" :key="l" scope="col">{{ l }}</th></tr></thead><tbody><tr v-for="(row,i) in history.counts" :key="i"><th scope="row">{{ history.labels[i] }}</th><td v-for="(n,j) in row" :key="j">{{ n }}</td></tr></tbody></table></div>
   <p class="widget-meta">The all-settings view combines counts across settings; no correlation, effect estimate or inference from absent values.</p>
   <p v-if="history.conflictingIds" class="widget-meta">{{ history.conflictingIds }} conflicting observation IDs in the local history were excluded from all settings. The original copies are retained in the private raw export.</p>
   <details><summary>Saved physiological observations ({{ history.recordCount }})</summary><article v-for="r in history.records" :key="r.id" class="widget-entry"><h3>{{ stamp(r.recordedAt) }} · {{ label(r.contextId) }}</h3><dl class="overview-responses"><div v-for="f in catalog.reportFields" :key="f.id"><dt>{{ f.label }}</dt><dd>{{ response(r.reports[f.id]) }}</dd></div><div v-for="f in catalog.timeFields" :key="f.id"><dt>{{ f.label }}</dt><dd>{{ r.timing[f.id]??'Not reported' }}</dd></div></dl><p v-if="r.glucose">Transcribed glucose: {{ r.glucose.value }} {{ r.glucose.unit }} · {{ r.glucose.source.replaceAll('_',' ') }} · measured {{ stamp(r.glucose.measuredAt) }}. No interpretation.</p><button class="text-button" @click="remove(r.id)">Delete observation</button></article></details>
  </section>
  <section v-show="section==='learn'" class="dashboard-widget"><p class="eyebrow">Mathematical demonstration · not personalized</p><h2>Homeostatic sleep pressure (Process S)</h2><p>During waking, the normalized model state rises towards an upper bound; during sleep it decays towards a lower bound. Circadian phase is a separate process not estimated here. Values are assumed, not measured.</p><div class="physiology-fields"><label>Illustrative wake duration (hours)<input v-model.number="parameters.wakeHours" type="range" min="0" max="24" step="1" /> {{ parameters.wakeHours }}</label><label>Illustrative sleep duration (hours)<input v-model.number="parameters.sleepHours" type="range" min="0" max="12" step="1" /> {{ parameters.sleepHours }}</label></div>
   <svg viewBox="0 0 340 172" class="sleep-pressure-plot" role="img" aria-label="Illustrative normalized sleep pressure rises during wake and falls during sleep"><path d="M36 20 V140 H316" fill="none" stroke="currentColor" opacity=".5"/><text x="29" y="24" text-anchor="end" font-size="10" fill="currentColor">1</text><text x="29" y="143" text-anchor="end" font-size="10" fill="currentColor">0</text><path :d="plot" stroke="var(--green)" stroke-width="2.5" fill="none"/><text x="36" y="157" font-size="10" fill="currentColor">0 h</text><text x="316" y="157" font-size="10" text-anchor="end" fill="currentColor">{{ parameters.wakeHours+parameters.sleepHours }} h</text></svg>
   <p>Initial {{ parameters.initial.toFixed(2) }} · end of wake {{ simulation.peak.toFixed(2) }} · end of sleep {{ simulation.final.toFixed(2) }}. Assumed time constants: {{ parameters.wakeTau }} h wake, {{ parameters.sleepTau }} h sleep. Not a concentration, personal estimate or sleep recommendation.</p>
  </section>
  <section v-show="section==='learn'" class="dashboard-widget"><h2>Biological systems</h2><p>General mechanistic background, not inferred personal parameters.</p><details v-for="system in catalog.systems" :key="system.id"><summary>{{ system.label }}</summary><p>{{ system.role }}</p><dl class="overview-responses"><div><dt>Substrates</dt><dd>{{ system.substrates.join(', ') }}</dd></div><div><dt>Potential influences</dt><dd>{{ system.influences.join(', ') }}</dd></div><div><dt>Observable experiences or future measurements</dt><dd>{{ system.observables.join(', ') }}</dd></div></dl><p v-for="id in system.sources" :key="id"><a :href="catalog.references.find(r=>r.id===id).url" target="_blank" rel="noopener noreferrer">{{ catalog.references.find(r=>r.id===id).title }}</a></p></details><ul><li v-for="limit in catalog.limits" :key="limit">{{ limit }}</li></ul><button class="secondary" @click="exportDefinition">Export physiological model definition</button></section>
 </section>
</template>
