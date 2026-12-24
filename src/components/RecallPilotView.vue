<script setup>
import {useActivityGuard} from '../experience/use-activity-guard.js'
import ActivityNotice from './ActivityNotice.vue'
import ActivityHeader from './ActivityHeader.vue'
import TaskTemporalContext from './TaskTemporalContext.vue'
import StartRetentionChoice from './StartRetentionChoice.vue'
import {computed,ref,watch,nextTick,onMounted,onBeforeUnmount} from 'vue'
import {localEnglishVoices,speakDigit} from '../adapters/spoken-digits.js'
const props=defineProps({execute:{type:Function,required:true},revision:Number,guided:{type:Object,default:null}})
const emit=defineEmits(['cognition','response','guided-return'])
const catalog=props.execute('recall.catalog')
const linkOptions=ref(props.execute('cognition.pre-task-options')),linkEnabled=ref(false),momentId=ref(''),physiologyId=ref('')
function refreshLinks(){linkOptions.value=props.execute('cognition.pre-task-options');momentId.value='';physiologyId.value=''}
const momentChoice=computed(()=>linkOptions.value.moments.find(r=>r.id===momentId.value))
const physiologyChoice=computed(()=>linkOptions.value.physiology.find(r=>r.id===physiologyId.value))
const linkConflict=computed(()=>momentChoice.value&&physiologyChoice.value&&momentChoice.value.contextId!==physiologyChoice.value.contextId)
const reportLabel=r=>new Date(r.recordedAt).toLocaleString()+' · '+r.contextId+' · '+Math.round(r.minutesBefore)+' min before options loaded'
const temporalDraft=ref({zone:null,minutesSinceWaking:null})
const retainStart=ref(false)
const history=computed(()=>{props.revision;return props.execute('recall.history').records})
const variantId=ref(props.guided?.variantId??catalog.variants[0].id),variant=computed(()=>catalog.variants.find(v=>v.id===variantId.value))
const instrumentId=ref(catalog.variants.find(v=>v.id===variantId.value).instrumentId)
const variants=computed(()=>catalog.variants.filter(v=>v.instrumentId===instrumentId.value))
function chooseInstrument(id){instrumentId.value=id;variantId.value=catalog.variants.find(v=>v.instrumentId===id).id}
const historyFilter=ref('all')
const visibleHistory=computed(()=>history.value.filter(r=>historyFilter.value==='all'||r.variantId===historyFilter.value))
const voiceId=ref(''),voices=ref([]),speech=typeof window!=='undefined'?window.speechSynthesis:null
const session=ref(null),response=ref([]),effort=ref('not_reported'),responseMethod=ref('not_reported'),error=ref(''),notice=ref(''),played=ref(false),playing=ref(false),deliveryFailed=ref(false)
useActivityGuard(()=>session.value?{kind:'task',label:'activity'}:null)
const phaseHeading=ref(null),startButton=ref(null),playButton=ref(null),heardButton=ref(null),discardButton=ref(null)
const phase=computed(()=>session.value?.phase??null)
watch(phase,next=>{
 // Focus the new phase, not each visual digit: advancing repeatedly keeps the same control.
 if(next)phaseHeading.value?.focus()
 else startButton.value?.focus()
},{flush:'post'})
let aborter=null,alive=true,sessionVoice=null
async function focusAfterSpeechStep(token,previous,next){
 await nextTick()
 if(alive&&session.value?.token===token&&previous&&
  (document.activeElement===previous||document.activeElement===document.body))next.value?.focus()
}
function refreshVoices(){voices.value=localEnglishVoices(speech);if(!voices.value.some(v=>v.voiceURI===voiceId.value))voiceId.value=voices.value[0]?.voiceURI||''}
onMounted(()=>{refreshVoices();speech?.addEventListener?.('voiceschanged',refreshVoices)})
function call(id,input){error.value='';try{return props.execute(id,input)}catch(e){error.value=e.message;return null}}
function start(){
 if(props.guided){
  try{
   const review=props.execute('longitudinal.snapshot-guidance',{id:props.guided.id,occurrenceId:props.guided.occurrenceId})
   if(!review.anchors.some(a=>a.kind===props.guided.kind&&a.id===variantId.value&&a.canStart))throw Error('This occurrence is no longer eligible for a guided attempt. Return to the programme or open the independent task.')
  }catch(e){error.value=e.message;return}
 }
 const voice=voices.value.find(v=>v.voiceURI===voiceId.value)
 const administration={renderer:'vue-digit-recall-v1',responseMethod:responseMethod.value,...(variant.value.modality==='auditory'?{voice:voice?.voiceURI||'',language:voice?.lang||''}:{})}
 const preTaskLink=linkEnabled.value&&(momentId.value||physiologyId.value)?{version:linkOptions.value.version,momentId:momentId.value||null,physiologyId:physiologyId.value||null}:null
 const next=call('recall.start',{variantId:variantId.value,administration,confirmed:true,...(temporalDraft.value.zone!==null||temporalDraft.value.minutesSinceWaking!==null?{temporalContext:{...temporalDraft.value}}:{}),...(retainStart.value&&variant.value.modality==='visual'?{recordExposure:true}:{}),...(preTaskLink?{preTaskLink}:{})})
 if(next){linkEnabled.value=false;momentId.value='';physiologyId.value='';retainStart.value=false;temporalDraft.value={zone:null,minutesSinceWaking:null};sessionVoice=variant.value.modality==='auditory'?voice:null;session.value=next;response.value=[];effort.value='not_reported';notice.value='';played.value=false;deliveryFailed.value=false}
}
function action(id,extra={}){
 const current=session.value
 const next=call(id,{sessionId:current.id,token:current.token,...extra})
 if(next){
  const previous=heardButton.value
  session.value=next;played.value=false;deliveryFailed.value=false;response.value=[]
  if(id==='recall.advance'&&next.modality==='auditory'&&next.phase==='present')void focusAfterSpeechStep(next.token,previous,playButton)
 }
}
async function play(){
 if(!session.value||played.value||playing.value||deliveryFailed.value)return
 const token=session.value.token,voice=sessionVoice
 const previous=document.activeElement===playButton.value?playButton.value:null
 playing.value=true;error.value='';aborter=new AbortController()
 try{
  await speakDigit({speech,Utterance:window.SpeechSynthesisUtterance,voice,digit:session.value.digit,signal:aborter.signal})
  if(alive&&session.value?.token===token){played.value=true;void focusAfterSpeechStep(token,previous,heardButton)}
 }catch(e){
  if(alive&&session.value?.token===token){
   error.value=e.message+' — discard this attempt and choose an available protocol.'
   deliveryFailed.value=true
   void focusAfterSpeechStep(token,previous,discardButton)
  }
 }finally{if(alive&&session.value?.token===token)playing.value=false}
}
function add(digit){if(phase.value==='respond'&&response.value.length<session.value.length)response.value.push(digit)}
function editResponseKey(event){
 if(phase.value!=='respond'||event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return
 if(event.target instanceof HTMLElement&&(event.target.isContentEditable||/^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)))return
 if(event.key==='Backspace'||catalog.digits.includes(event.key)){
  event.preventDefault()
  if(event.repeat)return
  if(event.key==='Backspace')response.value.pop()
  else add(event.key)
 }
}
function submit(){
 if(phase.value==='respond'&&response.value.length===session.value.length)action('recall.submit',{response:[...response.value]})
}
function cancel(){
 if(!session.value)return
 aborter?.abort()
 if(call('recall.cancel',{sessionId:session.value.id,confirmed:true})){sessionVoice=null;session.value=null;response.value=[];playing.value=false;played.value=false;deliveryFailed.value=false;notice.value='Unsaved attempt discarded.'}
}
function finish(){
 const result=call('recall.finish',{sessionId:session.value.id,effort:effort.value,consent:true})
 if(result){notice.value='Recall pilot saved locally.';sessionVoice=null;session.value=null;linkEnabled.value=false;refreshLinks();if(props.guided)emit('guided-return',result.id)}
}
function remove(id){if(window.confirm('Delete this saved recall attempt?'))call('recall.delete',{id,confirmed:true})}
const label=id=>catalog.variants.find(v=>v.id===id)?.label||id
onBeforeUnmount(()=>{alive=false;aborter?.abort();speech?.removeEventListener?.('voiceschanged',refreshVoices);if(session.value)try{props.execute('recall.cancel',{sessionId:session.value.id,confirmed:true})}catch{/* Profile switch already invalidated the old session. */}})
</script>
<template>
 <section class="workspace-view recall-pilot" aria-label="Interactive recall pilot">
  <ActivityHeader title="Sequence recall" :active="!!session">{{ catalog.constructQuestion }} This is a voluntary pilot, not a diagnostic test or a measure of general memory capacity.</ActivityHeader>
  <div v-if="guided" class="dashboard-widget"><p>Scheduled activity · {{guided.occurrenceId.replace('T',' ')}}. Saving the result does not attach it automatically.</p><button v-if="!session" class="secondary" @click="emit('guided-return',null)">Return to selected occurrence</button><p v-else>Discard the current attempt before returning without a result.</p></div>
  <div v-if="!session" class="dashboard-widget">
   <h2>Choose a task</h2>
   <div v-if="!guided" class="dashboard-top-actions recall-task-options" role="group" aria-label="Recall task"><button v-for="i in catalog.instruments" :key="i.id" class="secondary" :aria-pressed="instrumentId===i.id" @click="chooseInstrument(i.id)">{{ i.label }}</button></div>
   <p v-if="instrumentId==='backward-serial-digit-recall'">Example: if the presented digits are 2, 7, 4, enter 4, 7, 2. This changes the required operation, not just the layout.</p>
   <h2>Choose how to see or hear the numbers</h2>
   <label v-for="v in variants.filter(v=>!guided||v.id===guided.variantId)" :key="v.id" class="recall-choice"><input v-model="variantId" :disabled="!!guided" type="radio" name="recall-variant" :value="v.id" /> <b>{{ v.label }}</b> <span>{{ v.instruction }}</span></label>
   <p>One practice round, then six recorded rounds of three to five digits. There is no time limit. Don't write down or replay the digits; stop whenever you want.</p>
   <p v-if="variant.modality==='visual'">If you rely on spoken output to perceive digits, choose the spoken protocol instead. Changing the stimulus modality changes the protocol.</p>
   <div v-else><label>Local English speech voice<select v-model="voiceId"><option v-for="v in voices" :key="v.voiceURI" :value="v.voiceURI">{{ v.name }} ({{ v.lang }})</option></select></label><p v-if="!voices.length" role="status">No local English speech voice is available in this browser. You can try another device or choose visual digits if accessible to you.</p><p v-else>Use a comfortable listening volume. Audio comes from the browser's local voice; the application does not record your voice.</p></div>
   <label>How will you answer?<select v-model="responseMethod"><option value="not_reported">Not reported</option><option value="keyboard">Keyboard</option><option value="touch">Touch</option><option value="mouse">Mouse</option><option value="mixed">Mixed</option><option value="other">Other</option></select></label>
   <details class="research-alternative"><summary>Optional pre-task physiological context<span v-if="linkEnabled&&(momentId||physiologyId)"> · selected</span></summary><p>Optional links to existing reports (last {{ linkOptions.windowMinutes }} minutes). Nothing is selected by default; links, not copies, are saved with the result.</p><label><input type="checkbox" v-model="linkEnabled" @change="refreshLinks" /> Link existing observations</label>
    <template v-if="linkEnabled"><button type="button" class="secondary" @click="refreshLinks">Refresh available observations</button>
     <label for="recall-pre-moment">Earlier momentary check-in</label><select id="recall-pre-moment" v-model="momentId"><option value="">Do not link</option><option v-for="r in linkOptions.moments" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select>
     <label for="recall-pre-physiology">Earlier physiological observation</label><select id="recall-pre-physiology" v-model="physiologyId"><option value="">Do not link</option><option v-for="r in linkOptions.physiology" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select>
     <p v-if="linkConflict" role="status">Choose observations from the same reported setting, or link just one.</p><p v-if="!linkOptions.moments.length&&!linkOptions.physiology.length">No available recent reports. You can continue without linking.</p>
    </template></details>
   <TaskTemporalContext v-model="temporalDraft" />
   <StartRetentionChoice v-if="variant.modality==='visual'" v-model="retainStart" description-id="recall-start-retention-info" />
    <p class="widget-meta">Starting does not save answers. Choose Save at the end, or discard the attempt.</p><button ref="startButton" class="primary" :disabled="(variant.modality==='auditory'&&!voiceId)||(linkEnabled&&linkConflict)" @click="start">Start practice</button><button class="secondary" @click="emit('cognition')">Learn about thinking activities</button><button class="secondary" @click="emit('response')">Try response speed tasks</button>
  </div>
  <div v-else class="dashboard-widget recall-task" @keydown="editResponseKey">
   <p role="status">{{ session.practice?'Practice':'Trial '+(session.trial-1)+' of '+(session.totalTrials-1) }} · {{ label(session.variantId) }}</p>
   <template v-if="session.phase==='present'">
    <h2 ref="phaseHeading" tabindex="-1">Digit {{ session.position }} of {{ session.length }}</h2>
    <div v-if="session.modality==='visual'" class="recall-digit" data-recall-digit>{{ session.digit }}</div>
    <template v-else><p>The digit is spoken, not displayed.</p><button ref="playButton" class="secondary" :disabled="playing||played||deliveryFailed" @click="play">{{ playing?'Speaking…':played?'Digit played':'Play digit' }}</button></template>
    <button ref="heardButton" class="primary" :disabled="session.modality==='auditory'&&!played" @click="action('recall.advance')">{{ session.modality==='auditory'?'I heard the digit':'Next digit' }}</button>
   </template>
   <template v-else-if="session.phase==='respond'">
    <h2 ref="phaseHeading" tabindex="-1">{{ session.responseOrder==='reverse'?'Enter the sequence in reverse order':'Enter the sequence in the same order' }}</h2>
    <p>Use the keypad or number keys. Backspace removes the last digit.</p>
    <div role="status" aria-atomic="true">
     <p>{{ response.length }} of {{ session.length }} digits entered.</p>
     <div class="recall-response" role="group" aria-label="Your entered digits">{{ response.join(' · ') || 'No digits entered' }}</div>
    </div>
    <div class="recall-keypad"><button v-for="digit in catalog.digits" :key="digit" type="button" class="secondary" :disabled="response.length===session.length" :aria-label="'Enter '+digit" @click="add(digit)">{{ digit }}</button></div>
    <div class="dashboard-top-actions"><button class="secondary" :disabled="!response.length" @click="response.pop()">Undo last digit</button><button class="primary" :disabled="response.length!==session.length" @click="submit">Submit sequence</button></div>
   </template>
   <template v-else-if="session.phase==='feedback'"><h2 ref="phaseHeading" tabindex="-1">{{ session.practice?'Practice complete':'Trial complete' }}</h2><p v-if="session.practice">{{ session.practiceResult }}. The practice trial is not included in the result.</p><p v-else>There is no feedback on correctness until the pilot ends.</p><button class="primary" @click="action('recall.next')">Continue</button></template>
   <template v-else-if="session.phase==='complete'">
    <h2 ref="phaseHeading" tabindex="-1">Observed performance</h2><p>{{ session.summary.exactTrials }} of {{ session.summary.completedTrials }} sequences reproduced exactly; {{ session.summary.positionMatches }} of {{ session.summary.positions }} positions matched.</p>
    <label>How much effort did this task require? (optional)<select v-model="effort"><option v-for="choice in catalog.effortOptions" :key="choice" :value="choice">{{ choice.replaceAll('_',' ') }}</option></select></label>
    <p>Saving stores exact sequences, responses, device timestamps, protocol and reported administration details in this local profile. No score is added to your cognitive map.</p>
    <button class="primary" @click="finish">Save local result</button>
   </template>
   <button ref="discardButton" class="text-button" @click="cancel">Discard attempt</button>
  </div>
  <ActivityNotice :error="error" :message="notice" :saved="notice==='Recall pilot saved locally.'" />
  <div v-if="!session" class="dashboard-widget"><h2>Saved attempts</h2><label>Filter by protocol<select v-model="historyFilter"><option value="all">All protocols (shown separately)</option><option v-for="v in catalog.variants" :key="v.id" :value="v.id">{{ v.label }} — {{ v.responseOrder==='reverse'?'Reverse':'Forward' }}</option></select></label><p v-if="!visibleHistory.length">No saved recall attempts for this selection.</p><article v-for="entry in visibleHistory" :key="entry.id" class="widget-entry"><h3>{{ entry.responseOrder==='reverse'?'Reverse recall':'Forward recall' }} · {{ label(entry.variantId) }}</h3><p>{{ new Date(entry.recordedAt).toLocaleString() }} · protocol {{ entry.version }}</p><p>{{ entry.summary.exactTrials }} / {{ entry.summary.completedTrials }} exact sequences · {{ entry.summary.positionMatches }} / {{ entry.summary.positions }} matching positions · effort: {{ entry.effort.replaceAll('_',' ') }}</p><button class="secondary" @click="remove(entry.id)">Delete result</button></article></div>
  <details v-if="!session" class="participant-disclosure"><summary>What this does and does not tell us</summary><ul><li v-for="item in catalog.protocol.limitations" :key="item">{{ item }}</li></ul></details>
 </section>
</template>

<style scoped>
.recall-task h2:focus-visible {outline:2px solid currentColor;outline-offset:3px}
</style>
