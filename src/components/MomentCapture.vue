<script setup>
import {useActivityGuard} from '../experience/use-activity-guard.js'
import {computed,reactive,ref} from 'vue'
const props=defineProps({contexts:{type:Array,required:true},instrument:{type:Array,required:true},activities:{type:Array,required:true},recordMoment:{type:Function,required:true},compact:{type:Boolean,default:false}})
const emit=defineEmits(['saved','cancel','expand'])
const empty=()=>({contextId:props.contexts.some(c=>c.id==='self')?'self':props.contexts[0]?.id||'',activity:'unknown',answers:{},note:'',consent:false})
const draft=reactive(empty()),error=ref('')
const dirty=computed(()=>draft.contextId!==empty().contextId||draft.activity!=='unknown'||Object.values(draft.answers).some(Boolean)||!!draft.note||draft.consent)
useActivityGuard(()=>dirty.value?{kind:'draft',label:'check-in'}:null)
function clearDraft(){Object.assign(draft,empty());error.value=''}
function expand(){if(dirty.value){error.value='Save or cancel this check-in before opening the full check-in.';return}emit('expand')}
const fields=computed(()=>props.compact?props.instrument.filter(f=>['energy','effort'].includes(f.id)):props.instrument)
function save(){
 error.value=''
 try{
  const answers=Object.fromEntries(Object.entries(draft.answers).filter(([,v])=>typeof v==='string'&&v!==''))
  const receipt=props.recordMoment({contextId:draft.contextId,activity:draft.activity,answers,consent:draft.consent,...(!props.compact?{note:draft.note}:{})})
  Object.assign(draft,empty())
  emit('saved',receipt)
 }catch(e){error.value=e instanceof Error?e.message:'Could not save your moment'}
}
</script>
<template>
 <form :class="compact?'dashboard-widget quick-capture':'research-alternative'" @submit.prevent="save">
  <h3>{{ compact?'Quick check-in':'How are things right now?' }}</h3>
  <p>{{ compact?'Use the same momentary instrument as the full observation screen. Other fields remain unanswered.':'Answer about the present moment, not a past activity. Each entry receives the recording time from your device.' }}</p>
  <div :class="compact?'quick-fields':''">
   <label>Setting<select v-model="draft.contextId" required><option v-for="c in contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select></label>
   <label>Activity<select v-model="draft.activity"><option v-for="a in activities" :key="a" :value="a">{{ a }}</option></select></label>
   <fieldset v-for="field in fields" :key="field.id" class="facet-item">
    <legend>{{ field.label }}<template v-if="!compact"> · {{ field.kind }}</template></legend>
    <label>{{ field.question }}<select v-model="draft.answers[field.id]"><option value="">Not answered (optional)</option><option v-for="option in field.options" :key="option.id" :value="option.id">{{ option.label }}</option></select></label>
   </fieldset>
  </div>
  <label v-if="!compact">Optional note<textarea v-model="draft.note" maxlength="1000" rows="2"></textarea></label>
  <label :class="compact?'dashboard-consent':'research-consent'"><input type="checkbox" v-model="draft.consent" /> I choose to save this check-in in my local profile.</label>
  <div class="dashboard-top-actions"><button class="primary" type="submit" :disabled="!draft.consent">{{ compact?'Save moment':'Save current moment' }}</button><button v-if="compact" class="secondary" type="button" @click="emit('cancel')">Cancel</button><button v-else-if="dirty" class="secondary" type="button" @click="clearDraft">Clear unsaved check-in</button><button v-if="compact" class="text-button" type="button" @click="expand">Full check-in</button></div>
  <p v-if="error" role="alert">{{ error }}</p>
 </form>
</template>
