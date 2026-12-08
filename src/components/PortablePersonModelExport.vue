<script setup>
import {computed,ref} from 'vue'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const mode=ref('cognitive'),error=ref(''),notice=ref('')
const preview=computed(()=>{props.revision;return props.execute('export.portable-preview',{mode:mode.value})})
const text=computed(()=>JSON.stringify(preview.value,null,2))
function exportPortable(){
 error.value='';notice.value=''
 try{
  const result=props.execute('export.portable',{mode:mode.value,confirmed:true})
  downloadJson(result,'neuroprofiler-portable-person-model.json')
  notice.value='Portable configuration prepared.'
 }catch(e){error.value=e.message}
}
</script>
<template>
 <section class="dashboard-widget portable-profile-export" aria-labelledby="portable-profile-title">
  <p class="eyebrow">Interoperable person model</p>
  <h2 id="portable-profile-title">Take your model with you</h2>
  <p>Prepare a standalone versioned JSON configuration for another application or assistant. This is separate from the private backup. Direct identifiers, exact dates, notes, raw task responses and biological reports are excluded. Your characteristics may still be sensitive or recognizable.</p>
  <fieldset>
   <legend>Choose what to include</legend>
   <label><input v-model="mode" type="radio" value="cognitive"> Cognitive task summaries</label>
   <label><input v-model="mode" type="radio" value="contextual"> Contextual self-reports, appraisals and goals</label>
   <label><input v-model="mode" type="radio" value="combined"> Both</label>
  </fieldset>
  <p v-if="mode!=='contextual'">{{ preview.cognitiveProcesses.filter(p=>p.groups.length).length }} processes with eligible task observations. Unmeasured processes remain explicitly unknown.</p>
  <p v-if="mode!=='cognitive'">{{ preview.contextualSelfReports.settings.length }} settings with substantive reports or chosen goals. This may include personal topics; review before sharing.</p>
  <details>
   <summary>Inspect the complete export before sharing</summary>
   <pre tabindex="0" aria-label="Portable JSON preview">{{ text }}</pre>
  </details>
  <button class="primary" @click="exportPortable">Download selected configuration</button>
  <p role="status" v-if="notice">{{ notice }}</p><p role="alert" v-if="error">{{ error }}</p>
  <p class="widget-meta">No data is sent to another system by downloading. Results are exploratory, not diagnostic, and not suitable for consequential decisions.</p>
 </section>
</template>
<style scoped>
fieldset{display:grid;gap:.55rem;border:1px solid currentColor;border-radius:.5rem;padding:.75rem;min-width:0}
fieldset label{display:flex;gap:.6rem;align-items:baseline}
fieldset input{flex-shrink:0}
pre{max-height:24rem;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;padding:.75rem}
.portable-profile-export{min-width:0}
</style>
