<script setup>
import {computed,reactive,ref} from 'vue'
import DashboardWidget from './DashboardWidget.vue'
import { LAYOUTS,DASHBOARD_WIDGETS,composeDashboard,defaultDashboardPreferences,moveDashboardWidget } from '../experience/dashboard-composition.js'
const props=defineProps({profileName:{type:String,required:true},data:{type:Object,required:true},preferences:{type:Object,required:true},contexts:{type:Array,required:true},instrument:{type:Array,required:true},activities:{type:Array,required:true},recordMoment:{type:Function,required:true},storageError:{type:String,default:''}})
const emit=defineEmits(['preferences','action','refresh'])
const composition=computed(()=>composeDashboard(props.preferences))
const prefs=computed(()=>composition.value.preferences)
const configuring=ref(false)
const recording=ref(false)
const error=ref('')
const notice=ref('')
const emptyDraft=()=>({contextId:props.contexts.some(c=>c.id==='self')?'self':props.contexts[0]?.id||'',activity:'unknown',answers:{},consent:false})
const draft=reactive(emptyDraft())
const quickFields=computed(()=>props.instrument.filter(f=>['energy','effort'].includes(f.id)))
const widgetTitle=id=>DASHBOARD_WIDGETS.find(w=>w.id===id)?.title||id
const setPref=(key,value)=>emit('preferences',{...prefs.value,[key]:value})
function toggleWidget(id,visible){setPref('hidden',visible?prefs.value.hidden.filter(x=>x!==id):[...prefs.value.hidden,id])}
function saveMoment(){
 error.value='';notice.value=''
 try{
  const answers=Object.fromEntries(Object.entries(draft.answers).filter(([,v])=>typeof v==='string'&&v!==''))
  props.recordMoment({contextId:draft.contextId,activity:draft.activity,answers,consent:draft.consent})
  Object.assign(draft,emptyDraft());recording.value=false;notice.value='Moment saved locally.'
 }catch(e){error.value=e instanceof Error?e.message:'Could not save your moment'}
}
function cancelMoment(){Object.assign(draft,emptyDraft());error.value='';recording.value=false}
</script>
<template>
 <section class="personal-dashboard" :data-presentation="composition.presentation" :data-density="composition.density">
   <header class="dashboard-top">
     <div><p class="eyebrow">Personal understanding workspace</p><h1>{{ profileName }}</h1><p>What you have observed, what might explain it, and what you choose to explore.</p></div>
     <div class="dashboard-top-actions"><button class="primary" @click="recording=!recording" :aria-expanded="recording">Record a moment</button><button class="secondary" @click="configuring=!configuring" :aria-expanded="configuring">Customize view</button><button class="text-button" @click="emit('refresh')">Refresh</button></div>
   </header>
   <p v-if="notice" role="status">{{ notice }}</p>
   <form v-if="recording" class="dashboard-widget quick-capture" @submit.prevent="saveMoment">
     <h2>Quick check-in</h2><p>Use the same momentary instrument as the full observation screen. Other fields remain unanswered. Nothing is saved without your consent.</p>
     <div class="quick-fields">
       <label>Setting<select v-model="draft.contextId" required><option v-for="c in contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select></label>
       <label>Activity<select v-model="draft.activity"><option v-for="a in activities" :key="a" :value="a">{{ a }}</option></select></label>
       <label v-for="field in quickFields" :key="field.id">{{ field.question }}<select v-model="draft.answers[field.id]"><option value="">Leave unanswered</option><option v-for="option in field.options" :key="option.id" :value="option.id">{{ option.label }}</option></select></label>
     </div>
     <label class="dashboard-consent"><input type="checkbox" v-model="draft.consent" /> I choose to save this check-in in my local profile.</label>
     <div class="dashboard-top-actions"><button class="primary" type="submit" :disabled="!draft.consent">Save moment</button><button class="secondary" type="button" @click="cancelMoment">Cancel</button><button class="text-button" type="button" @click="emit('action','observe.moment')">Full check-in</button></div>
     <p v-if="error" role="alert">{{ error }}</p>
   </form>
   <section v-if="configuring" class="dashboard-widget dashboard-settings" aria-label="Customize dashboard">
     <h2>Make this workspace yours</h2><p>Choose how you want to explore your information. These settings are presentation preferences, not personality categories. They never change your observations or their meaning.</p>
     <div class="dashboard-presets"><button v-for="layout in LAYOUTS" :key="layout.id" :aria-pressed="prefs.layout===layout.id" @click="emit('preferences',defaultDashboardPreferences(layout.id))"><b>{{ layout.label }}</b><span>{{ layout.description }}</span></button></div>
     <div class="quick-fields"><label>Information density<select :value="prefs.density" @change="setPref('density',$event.target.value)"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label><label>Energy timeline<select :value="prefs.timelineView" @change="setPref('timelineView',$event.target.value)"><option value="plot">Plot with accessible list</option><option value="list">Text list</option></select></label></div>
     <h3>Choose and order dashboard widgets</h3>
     <div v-for="(id,index) in prefs.order" :key="id" class="dashboard-setting-row"><label><input type="checkbox" :checked="!prefs.hidden.includes(id)" @change="toggleWidget(id,$event.target.checked)" /> {{ widgetTitle(id) }}</label><div><button :disabled="index===0" :aria-label="'Move '+widgetTitle(id)+' earlier'" @click="emit('preferences',moveDashboardWidget(prefs,id,-1))">↑</button><button :disabled="index===prefs.order.length-1" :aria-label="'Move '+widgetTitle(id)+' later'" @click="emit('preferences',moveDashboardWidget(prefs,id,1))">↓</button></div></div>
     <p>All capabilities stay available through the main navigation, even when hidden here. A preset resets the widget selection and order.</p>
     <button class="secondary" @click="emit('preferences',defaultDashboardPreferences())">Reset dashboard</button>
     <p v-if="storageError" role="alert">{{ storageError }}</p>
   </section>
   <div v-if="!composition.widgets.length" class="dashboard-widget"><h2>Your dashboard is empty</h2><p>All original functions are still available in the navigation. Add widgets whenever you want.</p><button class="secondary" @click="configuring=true">Choose widgets</button></div>
   <div class="personal-dashboard-grid">
    <DashboardWidget v-for="widget in composition.widgets" :key="widget.id" :widget="widget" :data="data" :timeline-view="composition.timelineView" :presentation="composition.presentation" @action="emit('action',$event)" />
   </div>
   <footer class="dashboard-bottom"><p>Private, exploratory, optional. Observations are self-reports; possible explanations remain untested. Nothing is a requirement to change your behavior.</p><button class="text-button" @click="emit('action','research.evidence')">Scientific evidence</button><button class="text-button" @click="emit('action','method')">Privacy &amp; method</button></footer>
 </section>
</template>
