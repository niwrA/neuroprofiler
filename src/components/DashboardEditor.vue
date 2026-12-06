<script setup>
import {computed,ref,onMounted,onBeforeUnmount} from 'vue'
import {LAYOUTS,DASHBOARD_WIDGETS,defaultDashboardPreferences,moveDashboardWidget} from '../experience/dashboard-composition.js'
const props=defineProps({preferences:{type:Object,required:true},dirty:Boolean,error:String})
const emit=defineEmits(['change','apply','cancel','peek'])
const dialog=ref(null),mobile=ref(false)
let media
const widgetTitle=id=>DASHBOARD_WIDGETS.find(w=>w.id===id)?.title||id
const setPref=(key,value)=>emit('change',{...props.preferences,[key]:value})
function toggleWidget(id,visible){setPref('hidden',visible?props.preferences.hidden.filter(x=>x!==id):[...props.preferences.hidden,id])}
function syncMode(){
 const next=media.matches
 const el=dialog.value
 if(!el)return
 if(el.open&&mobile.value===next)return
 if(el.open)el.close()
 mobile.value=next
 if(next)el.showModal();else el.show()
 el.querySelector('h2')?.focus({preventScroll:true})
}
onMounted(()=>{media=window.matchMedia('(max-width: 1099px)');media.addEventListener('change',syncMode);syncMode()})
onBeforeUnmount(()=>{media?.removeEventListener('change',syncMode);dialog.value?.close()})
</script>
<template>
 <dialog ref="dialog" class="dashboard-editor" :aria-modal="mobile?'true':undefined" aria-labelledby="dashboard-editor-title" @cancel.prevent="emit('cancel')" @keydown.esc.stop.prevent="emit('cancel')">
  <header class="dashboard-editor-header">
   <div><p class="eyebrow">Customize workspace</p><h2 id="dashboard-editor-title" tabindex="-1">Make it yours</h2></div>
   <button type="button" class="editor-icon-button" aria-label="Close customization without saving" @click="emit('cancel')">×</button>
  </header>
  <div class="dashboard-editor-body">
   <p class="editor-intro">Changes appear in the live preview. Your saved layout stays unchanged until you apply.</p>
   <fieldset class="editor-section"><legend>Layout</legend>
    <div class="dashboard-presets editor-presets">
     <button v-for="layout in LAYOUTS" :key="layout.id" type="button" :aria-pressed="preferences.layout===layout.id" @click="emit('change',defaultDashboardPreferences(layout.id))"><b>{{ layout.label }}</b><span>{{ layout.description }}</span></button>
    </div>
    <p class="editor-hint">Selecting a preset resets widget order and visibility in the draft only.</p>
   </fieldset>
   <fieldset class="editor-section"><legend>Display</legend>
    <div class="editor-fields"><label>Information density<select :value="preferences.density" @change="setPref('density',$event.target.value)"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select></label><label>Energy timeline<select :value="preferences.timelineView" @change="setPref('timelineView',$event.target.value)"><option value="plot">Plot with accessible list</option><option value="list">Text list</option></select></label></div>
   </fieldset>
   <fieldset class="editor-section"><legend>Widgets</legend>
    <div v-for="(id,index) in preferences.order" :key="id" class="dashboard-setting-row"><label><input type="checkbox" :checked="!preferences.hidden.includes(id)" @change="toggleWidget(id,$event.target.checked)" /> {{ widgetTitle(id) }}</label><div class="editor-order"><button type="button" :disabled="index===0" :aria-label="'Move '+widgetTitle(id)+' earlier'" @click="emit('change',moveDashboardWidget(preferences,id,-1))">↑</button><button type="button" :disabled="index===preferences.order.length-1" :aria-label="'Move '+widgetTitle(id)+' later'" @click="emit('change',moveDashboardWidget(preferences,id,1))">↓</button></div></div>
   </fieldset>
   <button type="button" class="text-button editor-reset" @click="emit('change',defaultDashboardPreferences())">Reset to defaults</button>
   <p class="editor-hint">Hidden widgets remain accessible through the main navigation.</p>
  </div>
  <footer class="dashboard-editor-footer">
   <p v-if="error" role="alert" class="editor-error">{{ error }}</p>
   <p role="status" class="editor-status">{{ dirty?'Unsaved changes':'No unsaved changes' }}</p>
   <button v-if="mobile" type="button" class="secondary editor-peek" @click="emit('peek')">Preview full dashboard</button>
   <div class="editor-actions"><button type="button" class="secondary" @click="emit('cancel')">Cancel</button><button type="button" class="primary" @click="emit('apply')">Apply changes</button></div>
  </footer>
 </dialog>
</template>
