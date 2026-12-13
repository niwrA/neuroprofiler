<script setup>
import {useActivityGuard} from '../experience/use-activity-guard.js'
import ActivityNotice from './ActivityNotice.vue'
import {computed,ref,onBeforeUnmount,nextTick} from 'vue'
import QuestionInteraction from './QuestionInteraction.vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number,onboarding:Boolean})
const emit=defineEmits(['model','explore','saved'])
const catalog=props.execute('inquiry.catalog'),history=computed(()=>{props.revision;return props.execute('inquiry.history').records})
const region=ref(null),startButton=ref(null)
const contextId=ref('self'),session=ref(null),chosen=ref([]),error=ref(''),notice=ref(''),locked=ref(false),direction=ref('initial')
useActivityGuard(()=>session.value?{kind:'task',label:'activity'}:null)
let timer
const topic=id=>catalog.topics.find(t=>t.id===id)
const contextLabel=id=>catalog.contexts.find(c=>c.id===id)?.label||id
function call(id,input){error.value='';try{return props.execute(id,input)}catch(e){error.value=e.message;return null}}
function guard(){locked.value=true;clearTimeout(timer);timer=setTimeout(()=>locked.value=false,350)}
function update(next,dir='forward'){
 if(!next)return
 direction.value=dir
 session.value=next
 if(next.phase==='select')chosen.value=[...next.selectedTopics]
 if(next.item)guard()
 else nextTick(()=>region.value?.querySelector('[data-phase-heading]')?.focus())
}
function start(){notice.value='';update(call('inquiry.start',{contextId:contextId.value}),'initial')}
function answer({itemId,value}){if(locked.value||session.value?.item?.id!==itemId)return;guard();update(call('inquiry.answer',{sessionId:session.value.id,itemId,responseId:value}))}
function previous(){update(call('inquiry.previous',{sessionId:session.value.id}),'backward')}
function toggle(id,checked){if(checked&&chosen.value.length<catalog.maxTopics)chosen.value=[...chosen.value,id];else if(!checked)chosen.value=chosen.value.filter(v=>v!==id)}
function select(){update(call('inquiry.select',{sessionId:session.value.id,topicIds:chosen.value}))}
function close(message){session.value=null;notice.value=message;nextTick(()=>startButton.value?.focus())}
function cancel(){if(call('inquiry.cancel',{sessionId:session.value.id,confirmed:true}))close('Unsaved inquiry discarded.')}
function save(){if(call('inquiry.finish',{sessionId:session.value.id,consent:true})){close('Functional inquiry saved locally.');emit('saved')}}
function remove(id){if(window.confirm('Delete this saved inquiry?'))call('inquiry.delete',{id,confirmed:true})}
onBeforeUnmount(()=>{clearTimeout(timer);if(session.value)try{props.execute('inquiry.cancel',{sessionId:session.value.id,confirmed:true})}catch{}})
</script>
<template>
 <section ref="region" class="workspace-view functional-inquiry" aria-label="Functional inquiry">
  <template v-if="!session">
   <div class="page-intro"><p class="eyebrow">Functional self-description · exploratory</p><h1>How do you function?</h1><p>Explore your own experiences, preferences, strategies and conditions. This does not assign a type or update the original profile scores.</p></div>
   <div class="dashboard-widget"><h2>Start with your experience</h2><p>22 common questions, then optionally explore up to four topics (two questions each). Choose a setting and think about the last four weeks. Include your usual support and strategies.</p><label>Setting<select v-model="contextId"><option v-for="c in catalog.contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select></label><button ref="startButton" class="primary" @click="start">Start functional inquiry</button></div>
   <ActivityNotice :message="notice" :saved="notice==='Functional inquiry saved locally.'" />
   <div v-if="!onboarding" class="dashboard-widget"><h2>Saved inquiries</h2><p v-if="!history.length">No completed inquiries yet.</p><article v-for="entry in history" :key="entry.id" class="widget-entry"><h3>{{ contextLabel(entry.contextId) }}</h3><p>{{ new Date(entry.recordedAt).toLocaleString() }} · {{ entry.answered }} substantive frequency answers of {{ entry.administered }} administered items · {{ entry.version }}</p><p v-if="entry.selectedTopics.length">Follow-up: {{ entry.selectedTopics.map(id=>topic(id).label).join(', ') }}</p><button class="secondary" @click="remove(entry.id)">Delete inquiry</button></article><div class="dashboard-top-actions"><button class="primary" @click="emit('explore')">Explore conditions and personal meaning</button><button class="secondary" @click="emit('model')">Explore functional model</button></div></div>
  </template>
  <template v-else-if="session.item">
   <section class="assessment-view inquiry-assessment">
    <header class="assessment-toolbar"><div class="assessment-top"><button class="back-link assessment-leave" @click="cancel">← Discard inquiry</button><div class="assessment-position"><span role="status">{{ session.phase==='core'?'Common questions':'Follow-up' }} · {{ session.index+1 }} of {{ session.total }}</span><small>{{ contextLabel(session.contextId) }} · last four weeks</small></div><button class="text-button assessment-previous" :disabled="session.phase==='core'&&session.index===0" @click="previous">← Previous question</button></div><div class="progress" role="progressbar" aria-label="Inquiry question position" :aria-valuemin="1" :aria-valuemax="session.total" :aria-valuenow="session.index+1"><i :style="{width:(session.index+1)/session.total*100+'%'}"></i></div></header>
    <div class="question-panel"><div :key="session.item.id" class="assessment-step" :data-direction="direction"><div class="question-meta">{{ topic(session.item.topicId).label }} · {{ session.item.facet.replaceAll('_',' ') }}</div><QuestionInteraction :item="session.item" instruction="How often did this apply when you had a relevant opportunity? Include your usual support and strategies." :selected="session.currentAnswer" :locked="locked" @answer="answer" /></div></div>
   </section>
  </template>
  <template v-else-if="session.phase==='select'">
   <div class="page-intro"><p class="eyebrow">Optional follow-up</p><h1 tabindex="-1" data-phase-heading>What would you like to explore?</h1><p>Choose up to {{ catalog.maxTopics }} topics, or skip this step. Variation and uncertainty appear first; they are not problems or indicators of a disorder.</p></div>
   <p role="status">{{ chosen.length }} of {{ catalog.maxTopics }} topics selected · {{ chosen.length*2 }} additional questions</p>
   <div class="inquiry-topic-grid"><label v-for="t in session.suggestions" :key="t.id" class="dashboard-widget inquiry-topic"><input type="checkbox" :checked="chosen.includes(t.id)" :disabled="chosen.length>=catalog.maxTopics&&!chosen.includes(t.id)" @change="toggle(t.id,$event.target.checked)" /><span><b>{{ t.label }}</b><small>{{ t.contrast }}</small><small>{{ t.reason }}</small></span></label></div>
   <div class="dashboard-top-actions inquiry-actions"><button class="secondary" @click="previous">← Previous question</button><button class="primary" @click="select">{{ chosen.length?'Explore selected topics':'Skip follow-up' }}</button><button class="text-button" @click="cancel">Discard inquiry</button></div>
  </template>
  <template v-else>
   <div class="page-intro"><p class="eyebrow">Review before saving</p><h1 tabindex="-1" data-phase-heading>Your reported experiences</h1><p>These answers describe your experience in {{ contextLabel(session.contextId) }} during the last four weeks. They are not scores or estimates of ability. Unasked questions and missing responses remain distinct.</p></div>
   <div class="dashboard-widget"><details open><summary>{{ session.review.length }} administered questions</summary><dl class="inquiry-review"><template v-for="item in session.review" :key="item.itemId"><dt>{{ item.text }}</dt><dd>{{ item.label }}</dd></template></dl></details></div>
   <p>Saving stores the setting, protocol, timestamps and responses in this local profile. No legacy map score changes.</p>
   <div class="dashboard-top-actions"><button class="secondary" @click="previous">← Review previous step</button><button class="primary" @click="save">Save local inquiry</button><button class="text-button" @click="cancel">Discard inquiry</button></div>
  </template>
  <p v-if="error" role="alert">{{ error }}</p>
 </section>
</template>
