<script setup>
import {useActivityGuard} from '../experience/use-activity-guard.js'
import ActivityNotice from './ActivityNotice.vue'
import ActivityHeader from './ActivityHeader.vue'
import TaskTemporalContext from './TaskTemporalContext.vue'
import StartRetentionChoice from './StartRetentionChoice.vue'
import {computed,ref,onMounted,onBeforeUnmount,nextTick} from 'vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number,guided:{type:Object,default:null}})
const emit=defineEmits(['cognition','guided-return'])
const catalog=props.execute('response.catalog'),variantId=ref(props.guided?.variantId??catalog.protocols[0].id),inputMethod=ref('keyboard'),deviceContext=ref('not_reported')
const protocol=computed(()=>catalog.protocols.find(p=>p.id===variantId.value))
const temporalDraft=ref({zone:null,minutesSinceWaking:null})
const retainStart=ref(false)
const history=computed(()=>{props.revision;return props.execute('response.history').records})
const links=ref(props.execute('cognition.pre-task-options')),linkEnabled=ref(false),momentId=ref(''),physiologyId=ref('')
const session=ref(null),error=ref(''),notice=ref(''),stage=ref(null),onset=ref(null)
useActivityGuard(()=>session.value?{kind:'task',label:'activity'}:null)
const conflict=computed(()=>{const m=links.value.moments.find(r=>r.id===momentId.value),p=links.value.physiology.find(r=>r.id===physiologyId.value);return !!(m&&p&&m.contextId!==p.contextId)})
let timer=null,frame=null,alive=true
function refreshLinks(){links.value=props.execute('cognition.pre-task-options');momentId.value='';physiologyId.value=''}
const reportLabel=r=>new Date(r.recordedAt).toLocaleString()+' · '+r.contextId
function clearTimers(){if(timer!==null)clearTimeout(timer);if(frame!==null)cancelAnimationFrame(frame);timer=null;frame=null;onset.value=null}
function call(id,input){try{error.value='';return props.execute(id,input)}catch(e){error.value=e.message;return null}}
function schedule(){
 clearTimers();const current=session.value
 if(!current||current.phase!=='waiting')return
 timer=setTimeout(()=>{timer=null;if(!alive||session.value?.token!==current.token)return
  frame=requestAnimationFrame(()=>{frame=null;if(!alive||session.value?.token!==current.token)return
   if(document.hidden||!document.hasFocus()){interrupt();return}
   const shown=call('response.reveal',{sessionId:current.id,token:current.token});if(!shown){interrupt();return}
   onset.value=performance.now();session.value=shown;
   timer=setTimeout(()=>submit(null),catalog.deadlineMs)
  })
 },current.delayMs)
}
function start(){
 if(props.guided){
  try{
   const review=props.execute('longitudinal.snapshot-guidance',{id:props.guided.id,occurrenceId:props.guided.occurrenceId})
   if(!review.anchors.some(a=>a.kind===props.guided.kind&&a.id===variantId.value&&a.canStart))throw Error('This occurrence is no longer eligible for a guided attempt. Return to the programme or open the independent task.')
  }catch(e){error.value=e.message;return}
 }
 if(document.hidden||!document.hasFocus())return
 notice.value=''
 const preTaskLink=linkEnabled.value&&(momentId.value||physiologyId.value)?{version:links.value.version,momentId:momentId.value||null,physiologyId:physiologyId.value||null}:null
 const result=call('response.start',{variantId:variantId.value,administration:{renderer:'vue-response-v1',inputMethod:inputMethod.value,deviceContext:deviceContext.value,timingMethod:catalog.timingMethod},confirmed:true,...(temporalDraft.value.zone!==null||temporalDraft.value.minutesSinceWaking!==null?{temporalContext:{...temporalDraft.value}}:{}),...(retainStart.value?{recordExposure:true}:{}),...(preTaskLink?{preTaskLink}:{})})
 if(result){linkEnabled.value=false;momentId.value='';physiologyId.value='';retainStart.value=false;temporalDraft.value={zone:null,minutesSinceWaking:null};session.value=result;nextTick(()=>{stage.value?.focus();schedule()})}
}
function submit(response){
 const current=session.value;if(!current||!['waiting','stimulus'].includes(current.phase))return
 if(current.phase==='waiting'&&response===null)return
 if(document.hidden||!document.hasFocus()){interrupt();return}
 let latencyMs=current.phase==='stimulus'&&response!==null?performance.now()-onset.value:null
 if(latencyMs!==null&&latencyMs>catalog.deadlineMs){response=null;latencyMs=null}
 clearTimers()
 const result=call('response.submit',{sessionId:current.id,token:current.token,response,latencyMs})
 if(result){session.value=result;nextTick(()=>stage.value?.focus())}else interrupt()
}
function next(){
 const current=session.value;if(!current||current.phase!=='feedback')return
 const result=call('response.next',{sessionId:current.id,token:current.token});if(result){session.value=result;nextTick(()=>{stage.value?.focus();schedule()})}
}
function discard(message='Unsaved task discarded.'){
 clearTimers();const current=session.value
 if(current){try{props.execute('response.cancel',{sessionId:current.id,confirmed:true})}catch{/* scope may already be invalid */}}
 session.value=null;notice.value=message
}
function interrupt(){if(session.value&&['waiting','stimulus','feedback'].includes(session.value.phase))discard('Task interrupted because the page lost focus or timing became unavailable. No result saved.')}
function visibility(){if(document.hidden)interrupt()}
function keydown(e){
 if(!session.value||!['waiting','stimulus'].includes(session.value.phase)||inputMethod.value!=='keyboard'||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
 let response=protocol.value.targets.length===1?(e.code==='Space'?'go':null):({ArrowLeft:'left',ArrowRight:'right'}[e.key]||null)
 if(response){e.preventDefault();submit(response)}
}
function pointer(e,target){
 if(inputMethod.value==='keyboard'||e.pointerType!==inputMethod.value||e.button!==0||!e.isPrimary)return
 e.preventDefault();submit(target)
}
function finish(){
 const result=call('response.finish',{sessionId:session.value.id,consent:true})
 if(result){session.value=null;notice.value='Response task saved locally.';linkEnabled.value=false;refreshLinks();if(props.guided)emit('guided-return',result.id)}
}
function remove(id){if(window.confirm('Delete this saved response task?'))call('response.delete',{id,confirmed:true})}
const ms=v=>v===null?'Not available':Math.round(v)+' ms'
onMounted(()=>{window.addEventListener('keydown',keydown);window.addEventListener('blur',interrupt);document.addEventListener('visibilitychange',visibility)})
onBeforeUnmount(()=>{alive=false;clearTimers();window.removeEventListener('keydown',keydown);window.removeEventListener('blur',interrupt);document.removeEventListener('visibilitychange',visibility);if(session.value)try{props.execute('response.cancel',{sessionId:session.value.id,confirmed:true})}catch{}})
</script>
<template>
 <section class="workspace-view response-speed" aria-label="Response speed tasks">
  <ActivityHeader title="Response speed and accuracy" :active="!!session">Respond to a signal. We show response times and accuracy recorded by this browser, not a diagnosis or a measure of innate speed.</ActivityHeader>
  <div v-if="guided" class="dashboard-widget"><p>Scheduled activity · {{guided.occurrenceId.replace('T',' ')}}. Saving the result does not attach it automatically.</p><button v-if="!session" class="secondary" @click="emit('guided-return',null)">Return to selected occurrence</button><p v-else>Discard the current attempt before returning without a result.</p></div>
  <section v-if="!session" class="dashboard-widget">
   <h2>Choose a task</h2><div class="response-choices"><label v-for="p in catalog.protocols.filter(p=>!guided||p.id===guided.variantId)" :key="p.id"><input :disabled="!!guided" type="radio" name="response-variant" v-model="variantId" :value="p.id" /> <b>{{ p.label }}</b><span>{{ p.instruction }}</span></label></div>
   <div class="physiology-fields"><div><label for="response-input">Response method</label><select id="response-input" v-model="inputMethod"><option v-for="method in catalog.inputMethods" :key="method" :value="method">{{ method }}</option></select></div><div><label for="response-device">Device relative to previous attempts</label><select id="response-device" v-model="deviceContext"><option value="not_reported">Not reported / first attempt</option><option value="same_device">Same device (self-report)</option><option value="other_device">Other device (self-report)</option></select></div></div>
   <p>{{ catalog.practiceTrials }} practice and {{ catalog.scoredTrials }} scored trials. Wait for the target; respond as promptly and accurately as comfortable. After each trial, choose Continue. No flashing targets or sustained pressure; stop whenever you want.</p><p v-if="inputMethod==='keyboard'">Use {{ protocol.targets.length===1?'Space':'the Left and Right arrow keys' }} for responses.</p><p v-else>Use the visible response controls with the selected input method.</p>
   <details class="research-alternative"><summary>Optional pre-task physiological context<span v-if="linkEnabled&&(momentId||physiologyId)"> · selected</span></summary><p>Optional links to reports from the last {{ links.windowMinutes }} minutes. Nothing is selected by default; links are saved with the result.</p><label><input type="checkbox" v-model="linkEnabled" @change="refreshLinks" /> Link existing observations</label><template v-if="linkEnabled"><button class="secondary" @click="refreshLinks">Refresh available observations</button><label for="response-moment">Earlier momentary check-in</label><select id="response-moment" v-model="momentId"><option value="">Do not link</option><option v-for="r in links.moments" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select><label for="response-physiology">Earlier physiological observation</label><select id="response-physiology" v-model="physiologyId"><option value="">Do not link</option><option v-for="r in links.physiology" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select><p v-if="conflict">Choose reports from the same setting or link only one.</p></template></details>
   <TaskTemporalContext v-model="temporalDraft" />
   <StartRetentionChoice v-model="retainStart" description-id="response-start-retention-info" />
    <p class="widget-meta">Starting does not save answers. Choose Save at the end, or discard the attempt.</p><button class="primary" :disabled="linkEnabled&&conflict" @click="start">Start response practice</button><button class="secondary" @click="emit('cognition')">Learn about thinking activities</button>
  </section>
  <section v-else class="dashboard-widget" ref="stage" tabindex="-1">
   <p class="widget-meta" role="status">{{ session.practice?'Practice '+session.index:'Scored trial '+(session.index-catalog.practiceTrials) }} · {{ session.index }} / {{ session.total }}</p>
   <template v-if="['waiting','stimulus'].includes(session.phase)">
    <div class="response-target" :class="{revealed:session.phase==='stimulus'}" :data-response-phase="session.phase"><span v-if="session.phase==='waiting'">Wait</span><strong v-else>{{ session.target.toUpperCase() }}</strong></div>
    <div class="response-actions" v-if="inputMethod!=='keyboard'"><button v-for="t in protocol.targets" :key="t" class="secondary" @pointerdown="pointer($event,t)">{{ t==='go'?'Respond':t==='left'?'Left':'Right' }}</button></div><p v-else>{{ protocol.targets.length===1?'Press Space when GO appears.':'Press the arrow key matching the displayed direction.' }}</p>
   </template>
   <template v-else-if="session.phase==='feedback'"><h2>Trial complete</h2><p v-if="session.practice">Practice: {{ session.practiceOutcome }}. Practice is excluded from scored results.</p><p v-else>Scored feedback is withheld until completion.</p><button class="primary" @click="next">Continue</button></template>
   <template v-else-if="session.phase==='complete'"><h2>Observed response performance</h2><p>{{ session.summary.correct }} / {{ session.summary.completedTrials }} correct · {{ session.summary.incorrect }} wrong · {{ session.summary.early }} early · {{ session.summary.anticipatory }} anticipatory · {{ session.summary.omission }} omissions</p><p>Median correct latency: {{ ms(session.summary.medianCorrectMs) }} · median absolute deviation: {{ ms(session.summary.madCorrectMs) }}</p><p>Saving stores renderer-reported timings and trial outcomes locally. Not calibrated hardware timings.</p><button class="primary" @click="finish">Save response result</button></template>
   <button class="text-button" @click="discard()">Discard attempt</button>
  </section>
  <ActivityNotice :error="error" :message="notice" :saved="notice==='Response task saved locally.'" />
  <section v-if="!session" class="dashboard-widget"><h2>Saved response attempts</h2><p v-if="!history.length">No saved response attempts.</p><article class="widget-entry" v-for="r in history" :key="r.id"><h3>{{ catalog.protocols.find(p=>p.id===r.variantId)?.label }}</h3><p>{{ new Date(r.recordedAt).toLocaleString() }} · {{ r.administration.inputMethod }} · {{ r.administration.deviceContext.replaceAll('_',' ') }}</p><p>{{ r.summary.correct }} / {{ r.summary.completedTrials }} correct · median {{ ms(r.summary.medianCorrectMs) }} · MAD {{ ms(r.summary.madCorrectMs) }}</p><p>{{ r.summary.incorrect }} wrong · {{ r.summary.early }} early · {{ r.summary.anticipatory }} anticipatory · {{ r.summary.omission }} omissions</p><button class="text-button" @click="remove(r.id)">Delete result</button></article></section>
  <details v-if="!session" class="participant-disclosure"><summary>Interpretive boundaries</summary><ul><li v-for="l in catalog.limitations" :key="l">{{ l }}</li></ul></details>
 </section>
</template>
