<script setup>
import {computed,onMounted,onUnmounted,ref,watch} from 'vue'
import {LOCAL_PROFILE_STORAGE_KEY} from '../adapters/local-profile-repository.js'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const mode=ref('cognitive'),confirmed=ref(false),error=ref(''),notice=ref(''),freshnessTick=ref(0)
watch([mode,()=>props.revision],()=>{confirmed.value=false;notice.value='';error.value=''},{flush:'sync'})
// Storage notifications invalidate only the displayed preview/confirmation; no reload or scope switch.
const invalidate=()=>{confirmed.value=false;notice.value='';freshnessTick.value++}
const storageChanged=e=>{if(e.key===null||e.key===LOCAL_PROFILE_STORAGE_KEY){error.value='';invalidate()}}
onMounted(()=>window.addEventListener('storage',storageChanged))
onUnmounted(()=>window.removeEventListener('storage',storageChanged))
const previewResult=computed(()=>{
 props.revision;freshnessTick.value
 try{return {value:props.execute('export.portable-preview',{mode:mode.value}),error:''}}
 catch(e){return {value:null,error:e.message}}
})
const preview=computed(()=>previewResult.value.value)
const text=computed(()=>preview.value?JSON.stringify(preview.value,null,2):'')
function exportPortable(){
 if(!confirmed.value||!preview.value)return
 error.value='';notice.value=''
 try{
  const result=props.execute('export.portable',{mode:mode.value,confirmed:true})
  downloadJson(result,'neuroprofiler-portable-person-model.json')
  confirmed.value=false;notice.value='Portable configuration prepared.'
 }catch(e){invalidate();error.value=e.message}
}
</script>
<template>
 <section class="dashboard-widget portable-profile-export" aria-labelledby="portable-profile-title">
  <p class="eyebrow">Interoperable person model</p>
  <h2 id="portable-profile-title">Take your model with you</h2>
  <p>Choose a reduced export for another application. It excludes direct identifiers, exact dates, notes, raw responses and biological reports. It is not guaranteed anonymous.</p>
  <fieldset>
   <legend>Choose what to include</legend>
   <label><input v-model="mode" type="radio" value="cognitive"> Cognitive task summaries</label>
   <label><input v-model="mode" type="radio" value="contextual"> Contextual self-reports, appraisals and goals</label>
   <label><input v-model="mode" type="radio" value="combined"> Both</label>
  </fieldset>
  <template v-if="preview">
  <p v-if="mode!=='contextual'">{{ preview.cognitiveProcesses.filter(p=>p.groups.length).length }} processes with eligible task observations. Unmeasured processes remain explicitly unknown.</p>
  <p v-if="mode!=='cognitive'">{{ preview.contextualSelfReports.settings.length }} settings with substantive reports or chosen goals. This may include personal topics; review before sharing.</p>
  <details>
   <summary>Inspect the complete export before sharing</summary>
   <pre tabindex="0" aria-label="Portable JSON preview">{{ text }}</pre>
  </details>
  <label class="portable-confirm"><input type="checkbox" v-model="confirmed"> I choose to download this selected configuration.</label>
  <button class="primary" :disabled="!confirmed" @click="exportPortable">Download selected configuration</button>
  </template>
  <p v-else role="alert">{{ previewResult.error }}</p>
  <button v-if="!preview" class="secondary" disabled>Download unavailable</button>
  <p role="status" v-if="notice">{{ notice }}</p><p role="alert" v-if="error&&preview">{{ error }}</p>
  <p class="widget-meta">No data is sent to another system by downloading. Results are exploratory, not diagnostic, and not suitable for consequential decisions.</p>
 </section>
</template>
<style scoped>
fieldset{display:grid;gap:.55rem;border:1px solid currentColor;border-radius:.5rem;padding:.75rem;min-width:0}
fieldset label{display:flex;gap:.6rem;align-items:baseline}
fieldset input{flex-shrink:0}
pre{max-height:24rem;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;padding:.75rem}
.portable-profile-export{min-width:0}
.portable-confirm{display:flex;align-items:center;gap:.55rem;min-height:44px;margin:.5rem 0}
</style>
