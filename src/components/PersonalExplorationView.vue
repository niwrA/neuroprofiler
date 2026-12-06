<script setup>
import {computed,nextTick,ref,reactive} from 'vue'
import ExplorationReport from './ExplorationReport.vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const emit=defineEmits(['model'])
const catalog=props.execute('exploration.catalog')
const history=computed(()=>{props.revision;return props.execute('exploration.history').records})
const empty=()=>({contextId:catalog.contexts.find(c=>c.id==='self')?.id||catalog.contexts[0]?.id||'',topicId:'',appraisal:'',goal:'',contrastId:'',a:'',b:''})
const draft=reactive(empty()),error=ref(''),notice=ref('')
const topicField=ref(),historyHeading=ref()
const contrasts=computed(()=>catalog.contrasts.filter(c=>c.topicId===draft.topicId))
const contrast=computed(()=>contrasts.value.find(c=>c.id===draft.contrastId))
const ready=computed(()=>draft.contextId&&draft.topicId&&draft.appraisal&&draft.goal&&(!contrast.value||(draft.a&&draft.b)))
function clearContrast(){draft.a='';draft.b=''}
function changeTopic(){draft.contrastId='';draft.appraisal='';draft.goal='';clearContrast()}
async function save(){
 if(!ready.value)return
 error.value='';notice.value=''
 try{
  props.execute('exploration.record',{contextId:draft.contextId,topicId:draft.topicId,appraisal:draft.appraisal,goal:draft.goal,contrast:contrast.value?{id:contrast.value.id,a:draft.a,b:draft.b}:null,consent:true})
  const contextId=draft.contextId;Object.assign(draft,empty(),{contextId});notice.value='Personal exploration saved locally.'
  await nextTick();topicField.value?.focus()
 }catch(e){error.value=e.message}
}
async function remove(id){
 if(!window.confirm('Delete this saved exploration?'))return
 error.value='';notice.value=''
 try{
  props.execute('exploration.delete',{id,confirmed:true});notice.value='Personal exploration deleted.'
  await nextTick();historyHeading.value?.focus()
 }catch(e){error.value=e.message}
}
function contextLabel(id){return catalog.contexts.find(c=>c.id===id)?.label||id}
</script>
<template>
 <section class="workspace-view personal-exploration" aria-label="Personal exploration">
  <div class="page-intro"><p class="eyebrow">Personal evaluation · optional</p><h1>What matters to you?</h1><p>Explore a topic without assuming that a characteristic needs to change. You can value an experience and still find it costly, or prefer to change the circumstances rather than yourself.</p></div>
  <form class="dashboard-widget exploration-form" @submit.prevent="save">
   <h2>Explore one topic</h2><p>{{ catalog.instruction }}</p>
   <div class="exploration-fields"><label><span id="exploration-setting-label">Setting</span><select v-model="draft.contextId" aria-labelledby="exploration-setting-label" required @change="changeTopic"><option v-for="c in catalog.contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select></label><label><span id="exploration-topic-label">Topic</span><select ref="topicField" v-model="draft.topicId" aria-labelledby="exploration-topic-label" required @change="changeTopic"><option disabled value="">Choose a topic</option><option v-for="t in catalog.topics" :key="t.id" :value="t.id">{{ t.label }}</option></select></label></div>
   <template v-if="draft.topicId">
    <fieldset class="exploration-section"><legend>How do you evaluate your experience of this topic in this setting?</legend><div class="exploration-options"><label v-for="o in catalog.appraisals" :key="o.id"><input type="radio" name="appraisal" :value="o.id" v-model="draft.appraisal" required /> {{ o.label }}</label></div></fieldset>
    <fieldset class="exploration-section"><legend>What would you prefer to do next, if anything?</legend><p>Choose your main intention for now. This does not commit you to any action.</p><div class="exploration-options"><label v-for="o in catalog.goals" :key="o.id"><input type="radio" name="goal" :value="o.id" v-model="draft.goal" required /> {{ o.label }}</label></div></fieldset>
    <fieldset v-if="contrasts.length" class="exploration-section"><legend>Compare conditions (optional)</legend><label><span id="exploration-comparison-label">Condition comparison</span><select v-model="draft.contrastId" aria-labelledby="exploration-comparison-label" @change="clearContrast"><option value="">Do not compare conditions</option><option v-for="c in contrasts" :key="c.id" :value="c.id">{{ c.label }}</option></select></label>
     <template v-if="contrast"><p id="exploration-outcome" class="exploration-outcome"><b>{{ contrast.outcome }}</b></p><p id="exploration-opportunity">How often did this statement apply in each circumstance, when there was a relevant opportunity?</p><div class="exploration-contrast"><label v-for="condition in contrast.conditions" :key="condition.id"><span :id="'exploration-condition-'+condition.id">{{ condition.label }}</span><select v-model="draft[condition.id]" :aria-labelledby="'exploration-condition-'+condition.id" aria-describedby="exploration-outcome exploration-opportunity" required><option disabled value="">Choose a response</option><option v-for="o in catalog.responses" :key="o.value" :value="o.value">{{ o.label }}</option></select></label></div><small>These conditions need not have occurred equally often or be otherwise comparable. Select “No relevant opportunity” or “Not sure” where appropriate.</small></template>
    </fieldset>
   </template>
   <p>Saving stores your choices locally, with the selected setting and time of reporting. No score, diagnosis or recommendation to change is calculated.</p>
   <button type="submit" class="primary" :disabled="!ready">Save personal exploration</button>
  </form>
  <p v-if="error" role="alert">{{ error }}</p><p v-if="notice" role="status">{{ notice }}</p>
  <div class="dashboard-widget"><h2 ref="historyHeading" tabindex="-1">Saved explorations</h2><p v-if="!history.length">No personal explorations recorded yet.</p><ExplorationReport v-for="entry in history" :key="entry.id" :entry="entry" :setting-label="contextLabel(entry.contextId)" actions @model="emit('model',$event)" @delete="remove" /></div>
 </section>
</template>
