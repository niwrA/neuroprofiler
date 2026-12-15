<script setup>
import {useActivityGuard} from '../experience/use-activity-guard.js'
import {computed,ref,nextTick} from 'vue'
import MomentCapture from './MomentCapture.vue'
import DashboardWidget from './DashboardWidget.vue'
import DashboardEditor from './DashboardEditor.vue'
import DailyActivity from './DailyActivity.vue'
import {homeStage,todayInvitation} from '../experience/participant-navigation.js'
import {composeDashboard,normalizeDashboardPreferences} from '../experience/dashboard-composition.js'
const props=defineProps({profileName:{type:String,required:true},data:{type:Object,required:true},programmes:{type:Array,default:()=>[]},contextReady:Boolean,execute:{type:Function,required:true},preferences:{type:Object,required:true},contexts:{type:Array,required:true},instrument:{type:Array,required:true},activities:{type:Array,required:true},recordMoment:{type:Function,required:true},savePreferences:{type:Function,required:true},textCharts:{type:Boolean,default:false}})
const emit=defineEmits(['action','refresh'])
const homeHeading=ref(null)
const draft=ref(null),panelVisible=ref(false),error=ref(''),customizeButton=ref(null),resumeButton=ref(null)
const configuring=computed(()=>draft.value!==null)
const composition=computed(()=>composeDashboard(draft.value??props.preferences))
const dirty=computed(()=>configuring.value&&JSON.stringify(normalizeDashboardPreferences(props.preferences))!==JSON.stringify(normalizeDashboardPreferences(draft.value)))
useActivityGuard(()=>dirty.value?{kind:'draft',label:'dashboard layout'}:null)
const recording=ref(false),notice=ref(''),detailsVisible=ref(false),dailyMode=ref(''),welcomeError=ref('')
const stage=computed(()=>homeStage(props.data.summary,props.contextReady,props.preferences,props.programmes))
async function dismissWelcome(){try{props.savePreferences({...props.preferences,welcomeDismissed:true});welcomeError.value='';await nextTick();homeHeading.value?.focus({preventScroll:true})}catch(e){welcomeError.value=e.message}}
async function closeDaily(){const mode=dailyMode.value;dailyMode.value='';await nextTick();document.getElementById('daily-action-'+mode)?.focus({preventScroll:true})}
function openDaily(mode){if(recording.value&&mode!=='checkin')return;if(mode==='checkin'){dailyMode.value='';recording.value=true}else dailyMode.value=dailyMode.value===mode?'':mode}
const invitation=computed(()=>todayInvitation(props.data.summary,props.programmes))
const detailed=computed(()=>detailsVisible.value||configuring.value)
function startCustomization(){
 if(configuring.value)return
 notice.value=''
 error.value=''
 draft.value=normalizeDashboardPreferences(props.preferences)
 panelVisible.value=true
}
function change(value){draft.value=normalizeDashboardPreferences({...value,welcomeDismissed:props.preferences.welcomeDismissed});error.value=''}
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
       <div><p class="eyebrow">{{profileName}} · on this device</p><h1 ref="homeHeading" tabindex="-1">{{stage==='daily'||detailed?'Today':'Welcome to Neuroprofiler'}}</h1><p v-if="stage!=='daily'&&!detailed">Explore how you think, feel and act in everyday life.</p></div>
       <div class="dashboard-top-actions"><button v-if="detailed" class="secondary" :disabled="configuring" @click="openDaily('checkin')" :aria-expanded="recording">Record a moment</button><button ref="customizeButton" class="text-button" :disabled="configuring" @click="startCustomization" :aria-expanded="configuring">Customize view</button></div>
     </header>
     <p v-if="notice" role="status">{{ notice }}</p>
     <div v-if="configuring" class="dashboard-preview-bar">
      <div><b>Live preview</b><span>{{ dirty?'Unsaved layout':'Current layout' }}</span></div>
      <div v-if="!panelVisible" class="preview-bar-actions"><button ref="resumeButton" class="secondary" @click="panelVisible=true">Back to settings</button><button class="text-button" @click="endCustomization()">Cancel</button></div>
     </div>
     <MomentCapture v-if="recording" v-show="!configuring" compact :contexts="contexts" :instrument="instrument" :activities="activities" :record-moment="recordMoment" @saved="momentSaved" @cancel="recording=false" @expand="emit('action','observe.moment')" />
     <template v-if="!detailed">
      <section v-if="stage!=='daily'" class="dashboard-widget today-focus welcome-focus" aria-label="Welcome and setup">
       <p class="eyebrow">Getting started</p><h2>{{stage==='resume'?'Continue your first exploration':'Start with a few questions'}}</h2>
       <p>Answer some questions to start building your profile. You can also explore without doing the setup.</p>
       <ol class="welcome-steps"><li><strong>Describe your everyday life</strong><small>Broad settings only; no names or addresses.</small></li><li><strong>Answer initial questions</strong><small>22 common questions, with optional follow-up. Exploratory, not diagnostic.</small></li></ol>
       <div class="dashboard-top-actions"><button class="primary" @click="emit('action','welcome.start')">{{stage==='resume'?'Continue setup':'Get started'}}</button><button class="secondary" @click="dismissWelcome">Explore first</button></div>
       <p v-if="welcomeError" role="alert">{{welcomeError}}</p><p class="widget-meta">Your choice. Records stay in this browser; you can return to setup later.</p>
      </section>
      <template v-else>
       <section class="today-actions" aria-label="Daily activities"><h2>What would you like to do?</h2><p>Choose anything that interests you.</p><div class="daily-choices">
        <button class="discovery-choice" :disabled="recording" id="daily-action-tip" :aria-pressed="dailyMode==='tip'" @click="openDaily('tip')"><span><strong>Get a tip</strong><small>A small idea to try.</small></span><span aria-hidden="true">→</span></button>
        <button class="discovery-choice" :aria-expanded="recording" @click="openDaily('checkin')" aria-label="Check in: record a moment"><span><strong>Check in</strong><small>How are you doing now?</small></span><span aria-hidden="true">→</span></button>
        <button class="discovery-choice" :disabled="recording" id="daily-action-game" :aria-pressed="dailyMode==='game'" @click="openDaily('game')"><span><strong>Play a game</strong><small>A memory game or a quick puzzle.</small></span><span aria-hidden="true">→</span></button>
        <button class="discovery-choice" :disabled="recording" id="daily-action-question" :aria-pressed="dailyMode==='question'" @click="openDaily('question')"><span><strong>Ask a practical question</strong><small>Explore ideas for everyday situations.</small></span><span aria-hidden="true">→</span></button>
       </div></section>
       <DailyActivity v-if="dailyMode&&!recording" :key="dailyMode" :mode="dailyMode" :execute="execute" @close="closeDaily" @memory="emit('action','game.memory-garden')" @fireflies="emit('action','game.fireflies')" />
       <section v-if="invitation.action==='research.longitudinal'" class="today-evidence"><div><h2>{{invitation.title}}</h2><p>{{invitation.description}}</p></div><button class="secondary" @click="emit('action',invitation.action)">{{invitation.label}}</button></section>
       <div class="today-evidence"><div><h2>Your observations</h2><p>{{data.summary.momentCount}} check-ins · {{data.summary.inquiryCount}} inquiries · {{(data.summary.recallCount??0)+(data.summary.responseCount??0)+(data.summary.patternCount??0)+(data.summary.learningCount??0)+(data.summary.memoryGardenCount??0)}} saved activity results</p><small>These are counts of saved activities, not scores.</small></div><div class="dashboard-top-actions"><button class="secondary" @click="detailsVisible=true">Open evidence dashboard</button><button class="text-button" @click="emit('action','welcome.start')">{{contextReady?'Revisit initial questions':'Initial setup'}}</button></div></div>
      </template>
     </template>
     <template v-else>
     <div v-if="!configuring" class="today-evidence"><div><h2>Evidence dashboard</h2><p>Detailed observations in your chosen layout.</p></div><div class="dashboard-top-actions"><button class="secondary" @click="detailsVisible=false">Back to Today</button><button class="text-button" @click="emit('refresh')">Refresh</button></div></div>
     <div v-if="!composition.widgets.length" class="dashboard-widget"><h2>Your dashboard is empty</h2><p>All original functions are still available in the navigation. Add widgets whenever you want.</p><button v-if="!configuring" class="secondary" @click="startCustomization">Choose widgets</button><p v-else>Use the settings to show widgets.</p></div>
     <div class="personal-dashboard-grid">
      <DashboardWidget v-for="widget in composition.widgets" :key="widget.id" :widget="widget" :data="data" :timeline-view="textCharts?'list':composition.timelineView" :presentation="composition.presentation" :preview="configuring" @action="emit('action',$event)" />
     </div>
     </template>
     <footer class="dashboard-bottom"><p>Private, exploratory, optional. Observations are self-reports; possible explanations remain untested. Nothing is a requirement to change your behavior.</p><button class="text-button" :disabled="configuring" @click="emit('action','research.evidence')">Scientific evidence</button><button class="text-button" :disabled="configuring" @click="emit('action','method')">Privacy &amp; method</button></footer>
    </div>
    <DashboardEditor v-if="configuring&&panelVisible" :preferences="composition.preferences" :dirty="dirty" :error="error" @change="change" @apply="apply" @cancel="endCustomization()" @peek="peek" />
   </div>
 </section>
</template>
