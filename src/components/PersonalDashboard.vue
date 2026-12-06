<script setup>
import {computed,ref,nextTick} from 'vue'
import MomentCapture from './MomentCapture.vue'
import DashboardWidget from './DashboardWidget.vue'
import DashboardEditor from './DashboardEditor.vue'
import {composeDashboard,normalizeDashboardPreferences} from '../experience/dashboard-composition.js'
const props=defineProps({profileName:{type:String,required:true},data:{type:Object,required:true},preferences:{type:Object,required:true},contexts:{type:Array,required:true},instrument:{type:Array,required:true},activities:{type:Array,required:true},recordMoment:{type:Function,required:true},savePreferences:{type:Function,required:true},textCharts:{type:Boolean,default:false}})
const emit=defineEmits(['action','refresh'])
const draft=ref(null),panelVisible=ref(false),error=ref(''),customizeButton=ref(null),resumeButton=ref(null)
const configuring=computed(()=>draft.value!==null)
const composition=computed(()=>composeDashboard(draft.value??props.preferences))
const dirty=computed(()=>configuring.value&&JSON.stringify(normalizeDashboardPreferences(props.preferences))!==JSON.stringify(normalizeDashboardPreferences(draft.value)))
const recording=ref(false),notice=ref('')
function startCustomization(){
 if(configuring.value)return
 recording.value=false
 notice.value=''
 error.value=''
 draft.value=normalizeDashboardPreferences(props.preferences)
 panelVisible.value=true
}
function change(value){draft.value=normalizeDashboardPreferences(value);error.value=''}
async function endCustomization(message=''){
 panelVisible.value=false
 draft.value=null
 error.value=''
 notice.value=message
 await nextTick()
 customizeButton.value?.focus({preventScroll:true})
}
function apply(){
 try{
  if(dirty.value)props.savePreferences(normalizeDashboardPreferences(draft.value))
  endCustomization('Dashboard layout applied.')
 }catch(e){error.value=e instanceof Error?e.message:'Could not save dashboard layout'}
}
async function peek(){panelVisible.value=false;await nextTick();resumeButton.value?.focus({preventScroll:true})}
function momentSaved(){recording.value=false;notice.value='Moment saved locally.'}
</script>
<template>
 <section class="personal-dashboard" :data-presentation="composition.presentation" :data-density="composition.density" :data-customizing="configuring" :data-editor-visible="panelVisible">
   <div class="dashboard-edit-layout">
    <div class="dashboard-preview">
     <header class="dashboard-top">
       <div><p class="eyebrow">Personal understanding workspace</p><h1>{{ profileName }}</h1><p>What you have observed, what might explain it, and what you choose to explore.</p></div>
       <div class="dashboard-top-actions"><button class="primary" :disabled="configuring" @click="recording=!recording" :aria-expanded="recording">Record a moment</button><button ref="customizeButton" class="secondary" :disabled="configuring" @click="startCustomization" :aria-expanded="configuring">Customize view</button><button class="text-button" :disabled="configuring" @click="emit('refresh')">Refresh</button></div>
     </header>
     <p v-if="notice" role="status">{{ notice }}</p>
     <div v-if="configuring" class="dashboard-preview-bar">
      <div><b>Live preview</b><span>{{ dirty?'Unsaved layout':'Current layout' }}</span></div>
      <div v-if="!panelVisible" class="preview-bar-actions"><button ref="resumeButton" class="secondary" @click="panelVisible=true">Back to settings</button><button class="text-button" @click="endCustomization()">Cancel</button></div>
     </div>
     <MomentCapture v-if="recording&&!configuring" compact :contexts="contexts" :instrument="instrument" :activities="activities" :record-moment="recordMoment" @saved="momentSaved" @cancel="recording=false" @expand="emit('action','observe.moment')" />
     <div v-if="!composition.widgets.length" class="dashboard-widget"><h2>Your dashboard is empty</h2><p>All original functions are still available in the navigation. Add widgets whenever you want.</p><button v-if="!configuring" class="secondary" @click="startCustomization">Choose widgets</button><p v-else>Use the settings to show widgets.</p></div>
     <div class="personal-dashboard-grid">
      <DashboardWidget v-for="widget in composition.widgets" :key="widget.id" :widget="widget" :data="data" :timeline-view="textCharts?'list':composition.timelineView" :presentation="composition.presentation" :preview="configuring" @action="emit('action',$event)" />
     </div>
     <footer class="dashboard-bottom"><p>Private, exploratory, optional. Observations are self-reports; possible explanations remain untested. Nothing is a requirement to change your behavior.</p><button class="text-button" :disabled="configuring" @click="emit('action','research.evidence')">Scientific evidence</button><button class="text-button" :disabled="configuring" @click="emit('action','method')">Privacy &amp; method</button></footer>
    </div>
    <DashboardEditor v-if="configuring&&panelVisible" :preferences="composition.preferences" :dirty="dirty" :error="error" @change="change" @apply="apply" @cancel="endCustomization()" @peek="peek" />
   </div>
 </section>
</template>
