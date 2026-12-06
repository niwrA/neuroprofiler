<script setup>
import {computed,ref} from 'vue'
import MomentCapture from './MomentCapture.vue'
import DashboardWidget from './DashboardWidget.vue'
import { LAYOUTS,DASHBOARD_WIDGETS,composeDashboard,defaultDashboardPreferences,moveDashboardWidget } from '../experience/dashboard-composition.js'
const props=defineProps({profileName:{type:String,required:true},data:{type:Object,required:true},preferences:{type:Object,required:true},contexts:{type:Array,required:true},instrument:{type:Array,required:true},activities:{type:Array,required:true},recordMoment:{type:Function,required:true},storageError:{type:String,default:''},textCharts:{type:Boolean,default:false}})
const emit=defineEmits(['preferences','action','refresh'])
const composition=computed(()=>composeDashboard(props.preferences))
const prefs=computed(()=>composition.value.preferences)
const configuring=ref(false)
const recording=ref(false)
const notice=ref('')
const widgetTitle=id=>DASHBOARD_WIDGETS.find(w=>w.id===id)?.title||id
const setPref=(key,value)=>emit('preferences',{...prefs.value,[key]:value})
function toggleWidget(id,visible){setPref('hidden',visible?prefs.value.hidden.filter(x=>x!==id):[...prefs.value.hidden,id])}
function momentSaved(){recording.value=false;notice.value='Moment saved locally.'}
</script>
<template>
 <section class="personal-dashboard" :data-presentation="composition.presentation" :data-density="composition.density">
   <header class="dashboard-top">
     <div><p class="eyebrow">Personal understanding workspace</p><h1>{{ profileName }}</h1><p>What you have observed, what might explain it, and what you choose to explore.</p></div>
     <div class="dashboard-top-actions"><button class="primary" @click="recording=!recording" :aria-expanded="recording">Record a moment</button><button class="secondary" @click="configuring=!configuring" :aria-expanded="configuring">Customize view</button><button class="text-button" @click="emit('refresh')">Refresh</button></div>
   </header>
   <p v-if="notice" role="status">{{ notice }}</p>
   <MomentCapture v-if="recording" compact :contexts="contexts" :instrument="instrument" :activities="activities" :record-moment="recordMoment" @saved="momentSaved" @cancel="recording=false" @expand="emit('action','observe.moment')" />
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
    <DashboardWidget v-for="widget in composition.widgets" :key="widget.id" :widget="widget" :data="data" :timeline-view="textCharts?'list':composition.timelineView" :presentation="composition.presentation" @action="emit('action',$event)" />
   </div>
   <footer class="dashboard-bottom"><p>Private, exploratory, optional. Observations are self-reports; possible explanations remain untested. Nothing is a requirement to change your behavior.</p><button class="text-button" @click="emit('action','research.evidence')">Scientific evidence</button><button class="text-button" @click="emit('action','method')">Privacy &amp; method</button></footer>
 </section>
</template>
