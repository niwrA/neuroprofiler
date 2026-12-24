<script setup>
import {computed,nextTick,onMounted,onBeforeUnmount,ref} from 'vue'
import {memoryLoadLimit} from '../application/assessment-games.js'
import MemoryGardenRoundShare from './MemoryGardenRoundShare.vue'
import {useActivityGuard} from '../experience/use-activity-guard.js'
const props=defineProps({execute:{type:Function,required:true}})
const emit=defineEmits(['done'])
const grid=ref(4),load=ref(4),exposure=ref(4000),measure=ref(false),method=ref('not_reported'),withZone=ref(false),awake=ref(''),momentId=ref(''),physiologyId=ref(''),contextOptions=ref(null)
const phase=ref('setup'),round=ref(null),selected=ref([]),result=ref(null),suggestion=ref(null),error=ref(''),heading=ref(null),firstCell=ref(null),specification=ref(null),history=ref({records:[],excludedCount:0}),saved=ref(false),consent=ref(false)
const loadNotice=ref(''),board=ref(null)
const loadLimit=computed(()=>memoryLoadLimit(grid.value))
function setGrid(event){
 grid.value=Number(event.target.value)
 const previous=load.value
 load.value=Math.min(load.value,loadLimit.value)
 loadNotice.value=previous===load.value?'':`This grid fits up to ${load.value} shapes. The count was adjusted.`
}
const active=computed(()=>phase.value==='prepare'||phase.value==='show'||phase.value==='recall')
const pending=computed(()=>phase.value==='result'&&round.value?.mode==='adaptive'&&!saved.value)
useActivityGuard(()=>active.value||pending.value?{kind:'task',label:'Memory Garden'}:null)
let timer=null,frame=null,visibilityFrame=null
const size=computed(()=>round.value?.conditions.gridSize??grid.value)
const cells=computed(()=>Array.from({length:size.value**2},(_,i)=>i))
const shown=i=>phase.value==='show'&&round.value?.targetCells.includes(i)
const chosen=i=>selected.value.includes(i)
const focusHeading=()=>nextTick(()=>heading.value?.focus({preventScroll:true}))
function clearTiming(){
 if(timer!==null)clearTimeout(timer)
 if(frame!==null)cancelAnimationFrame(frame)
 if(visibilityFrame!==null)cancelAnimationFrame(visibilityFrame)
 timer=frame=visibilityFrame=null
}
function wholePatternVisible(){
 const rect=board.value?.getBoundingClientRect()
 const viewport=window.visualViewport
 const top=Math.max(viewport?.offsetTop??0,document.querySelector('.topbar')?.getBoundingClientRect().bottom??0)
 const left=viewport?.offsetLeft??0
 const bottom=(viewport?.offsetTop??0)+(viewport?.height??window.innerHeight)
 const right=left+(viewport?.width??window.innerWidth)
 return !!rect&&rect.width>0&&rect.height>0&&rect.top>=top-.5&&rect.bottom<=bottom+.5&&rect.left>=left-.5&&rect.right<=right+.5
}
const viewportRefusal='The whole pattern must stay visible. Use a taller window or rotate your device and start a fresh round.'
function checkExposure(){
 if(phase.value!=='show')return
 if(document.hidden){interrupt();return}
 if(!wholePatternVisible()){interrupt(viewportRefusal);return}
 visibilityFrame=requestAnimationFrame(checkExposure)
}
function beginExposure(){
 if(phase.value!=='prepare')return
 board.value?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})
 if(!wholePatternVisible()){interrupt(viewportRefusal);return}
 phase.value='show'
 // Approximate browser callback interval, not verified display exposure.
 frame=requestAnimationFrame(()=>{
  frame=null
  if(phase.value!=='show'||document.hidden){interrupt();return}
  if(!wholePatternVisible()){interrupt(viewportRefusal);return}
  const began=performance.now()
  checkExposure()
  timer=setTimeout(()=>{
   timer=null
   if(document.hidden){interrupt();return}
   if(!wholePatternVisible()){interrupt(viewportRefusal);return}
   clearTiming()
   try{
    round.value=props.execute('memory-garden.presented',{sessionId:round.value.id,elapsedMs:performance.now()-began})
    phase.value='recall';nextTick(()=>firstCell.value?.focus({preventScroll:true}))
   }catch(e){if(reset())error.value=e.message}
  },round.value.conditions.exposureMs)
 })
}
function refreshHistory(){history.value=props.execute('memory-garden.history')}
function contextChoices(){try{contextOptions.value=props.execute('cognition.pre-task-options')}catch(e){error.value=e.message}}
function start(){
 clearTiming();error.value='';loadNotice.value='';result.value=null;suggestion.value=null;selected.value=[];saved.value=false;consent.value=false
 try{
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  const input={request:{gridSize:grid.value,objectCount:load.value,exposureMs:exposure.value,seed},mode:measure.value?'adaptive':'recreation',inputMethod:measure.value?method.value:'not_reported',confirmed:true}
  if(measure.value&&(withZone.value||awake.value!==''))input.temporalContext={zone:withZone.value?Intl.DateTimeFormat().resolvedOptions().timeZone:null,minutesSinceWaking:awake.value===''?null:Number(awake.value)}
  if(measure.value&&(momentId.value||physiologyId.value))input.preTaskLink={version:'pre-task-link.1',momentId:momentId.value||null,physiologyId:physiologyId.value||null}
  round.value=props.execute('memory-garden.start',input)
  phase.value='prepare'
  frame=requestAnimationFrame(()=>{frame=null;beginExposure()})
  focusHeading()
 }catch(e){phase.value='setup';error.value=e.message}
}
function toggle(i){if(phase.value!=='recall')return;selected.value=chosen(i)?selected.value.filter(x=>x!==i):[...selected.value,i]}
function finish(){
 if(phase.value!=='recall')return
 try{
  round.value=props.execute('memory-garden.submit',{sessionId:round.value.id,selectedCells:selected.value})
  result.value=round.value.outcome
  suggestion.value=props.execute('game.memory-garden.next-load',{request:{objectCount:result.value.targets,hits:result.value.hits,falseSelections:result.value.falseSelections,misses:result.value.misses,gridSize:round.value.conditions.gridSize}})
  if(round.value.mode==='recreation')props.execute('memory-garden.cancel',{sessionId:round.value.id,confirmed:true})
  phase.value='result';error.value='';focusHeading()
 }catch(e){error.value=e.message}
}
function cancelSession(){if(round.value&&!saved.value&&(active.value||pending.value))props.execute('memory-garden.cancel',{sessionId:round.value.id,confirmed:true})}
function reset(useSuggestion=false){clearTiming();try{cancelSession()}catch(e){error.value=e.message;return false}if(useSuggestion&&suggestion.value)load.value=suggestion.value.objectCount;phase.value='setup';round.value=null;selected.value=[];result.value=null;suggestion.value=null;saved.value=false;consent.value=false;error.value='';measure.value=false;withZone.value=false;awake.value='';momentId.value='';physiologyId.value='';contextChoices();focusHeading();return true}
function done(){if(reset())emit('done')}
function save(){try{props.execute('memory-garden.save',{sessionId:round.value.id,consent:consent.value});saved.value=true;error.value='';refreshHistory()}catch(e){error.value=e.message}}
function remove(id){if(!window.confirm('Delete this saved round from this device?'))return;try{props.execute('memory-garden.delete',{id,confirmed:true});refreshHistory();error.value=''}catch(e){error.value=e.message}}
function interrupt(message){if(active.value&&reset())error.value=typeof message==='string'?message:'The round was interrupted. Start a fresh round when you are ready.'}
function onVisibility(){if(document.hidden)interrupt()}
onMounted(()=>{document.addEventListener('visibilitychange',onVisibility);window.addEventListener('blur',interrupt);try{specification.value=props.execute('game.describe-measurement',{request:{family:'memory-garden'}});refreshHistory();contextChoices()}catch(e){error.value=e.message}focusHeading()})
onBeforeUnmount(()=>{clearTiming();try{cancelSession()}catch{}document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('blur',interrupt)})
</script>
<template>
 <section class="workspace-view memory-garden" aria-label="Memory Garden">
  <header class="page-intro"><h1 ref="heading" tabindex="-1">Memory Garden</h1><p v-if="phase==='setup'">Remember where the shapes appear, then put them back.</p><p v-else-if="phase==='prepare'||phase==='show'">Remember the marked squares.</p><p v-else-if="phase==='recall'">Choose the squares where you saw a shape.</p></header>
  <p v-if="error" role="alert">{{error}}</p>
  <template v-if="phase==='setup'">
   <div class="memory-settings">
    <label>Grid size <select :value="grid" @change="setGrid"><option :value="3">3 × 3</option><option :value="4">4 × 4</option><option :value="5">5 × 5</option></select></label>
    <label>Shapes to remember <select v-model.number="load" @change="loadNotice=''"><option v-for="n in loadLimit-1" :key="n" :value="n+1">{{n+1}}</option></select></label>
    <label>Viewing time <select v-model.number="exposure"><option v-for="n in 7" :key="n" :value="(n+1)*1000">{{n+1}} seconds</option></select></label>
   </div>
   <p v-if="loadNotice" role="status" class="widget-meta">{{loadNotice}}</p>
   <label class="memory-consent"><input type="checkbox" v-model="measure"> Let me save this round as an observation</label>
   <p class="widget-meta">Optional, for this round only. This enables the later Save choice; nothing is saved unless you also confirm at the end. No time limit for choosing squares.</p>
   <details v-if="measure" class="participant-disclosure"><summary>Optional context</summary>
    <p class="widget-meta">These optional details are saved only with a separately confirmed result.</p>
    <div class="memory-context">
     <label>Planned input method <select v-model="method"><option value="not_reported">Not reported</option><option value="keyboard">Keyboard</option><option value="touch">Touch</option><option value="mouse">Mouse</option><option value="mixed">Mixed</option></select></label>
     <label class="memory-consent"><input type="checkbox" v-model="withZone"> Include device timezone at start</label>
     <label>Minutes since waking (optional) <input type="number" min="0" max="10080" step="1" v-model="awake"></label>
     <label v-if="contextOptions?.moments?.length">Link a recent check-in <select v-model="momentId"><option value="">None</option><option v-for="m in contextOptions.moments" :key="m.id" :value="m.id">{{new Date(m.recordedAt).toLocaleString()}} · {{m.contextId}}</option></select></label>
     <label v-if="contextOptions?.physiology?.length">Link a recent physical-state report <select v-model="physiologyId"><option value="">None</option><option v-for="p in contextOptions.physiology" :key="p.id" :value="p.id">{{new Date(p.recordedAt).toLocaleString()}} · {{p.contextId}}</option></select></label>
    </div>
   </details>
   <div class="memory-actions"><button class="primary" @click="start">Start round</button><button class="secondary" @click="emit('done')">Back to Today</button></div>
   <details v-if="specification" class="participant-disclosure"><summary>What does this activity explore?</summary><p>Spatial recall under a chosen viewing time and memory load. Visual discrimination, attention, familiarity and input can affect the result. This is not a validated memory score. Timing is estimated from browser callbacks, not actual screen exposure.</p></details>
   <details class="participant-disclosure"><summary>Saved rounds ({{history.records.length}})</summary><p>Each result is shown with its own conditions. Different conditions are not pooled; prior unsaved play is unknown.</p><p v-if="history.excludedCount" role="alert">{{history.excludedCount}} stored item(s) excluded. Use private raw export before resolving storage issues.</p><p v-if="!history.records.length">No saved rounds yet.</p><article v-for="r in history.records" :key="r.id" class="memory-history"><strong>{{r.outcome.hits}} of {{r.objectCount}} remembered</strong><p>{{new Date(r.startedAt).toLocaleString()}} · {{r.gridSize}} × {{r.gridSize}} · {{r.exposureMs/1000}} s planned · {{r.inputMethod.replaceAll('_',' ')}} (reported)</p><p>{{r.outcome.falseSelections}} extra · {{r.outcome.misses}} missed · {{r.knownPriorSaved.sameConditionsBeforeStart}} earlier saved with matching conditions and input report</p><details><summary>Measurement details</summary><p>{{r.version}} · {{r.generatorRevision}} · browser callback interval {{Math.round(r.presentation.elapsedMs)}} ms</p><p>Time context: {{r.temporalContext.status.replaceAll('_',' ')}} · linked observations: {{r.preTask.replaceAll('_',' ')}}</p></details><button class="text-button" @click="remove(r.id)">Delete round</button></article></details>
  </template>
  <template v-else-if="active||phase==='result'">
   <div ref="board" class="memory-grid" :style="{'--memory-columns':size}" :aria-label="phase==='show'?'Pattern to remember':phase==='result'?'Round result':'Choose remembered squares'">
    <template v-for="i in cells" :key="i">
     <button v-if="phase==='recall'" :ref="el=>{if(i===0)firstCell=el}" type="button" class="memory-cell" :class="{marked:chosen(i)}" :aria-label="'Row '+(Math.floor(i/size)+1)+', column '+(i%size+1)" :aria-pressed="chosen(i)" @click="toggle(i)"><span v-if="chosen(i)" class="memory-shape" aria-hidden="true">◆</span></button>
     <div v-else class="memory-cell" :class="{marked:shown(i)||(phase==='result'&&round.targetCells.includes(i)),wrong:phase==='result'&&chosen(i)&&!round.targetCells.includes(i),missed:phase==='result'&&!chosen(i)&&round.targetCells.includes(i)}" aria-hidden="true"><span v-if="shown(i)||(phase==='result'&&round.targetCells.includes(i))" class="memory-shape">◆</span><span v-else-if="phase==='result'&&chosen(i)">×</span></div>
    </template>
   </div>
   <template v-if="phase==='prepare'||phase==='show'"><p class="widget-meta">The pattern will disappear automatically.</p><button class="secondary" @click="reset()">Cancel round</button></template>
   <template v-else-if="phase==='recall'"><p>{{selected.length}} selected · {{round.conditions.objectCount}} to remember</p><div class="memory-actions"><button class="primary" @click="finish">Check my answer</button><button class="secondary" @click="reset()">Cancel round</button></div></template>
   <template v-else>
    <div role="status" class="memory-result"><h2>{{result.hits}} of {{result.targets}} remembered</h2><p>{{result.falseSelections}} extra · {{result.misses}} missed. This is the result of one round, not a memory assessment.</p><p v-if="suggestion.reason!=='same'">Try {{suggestion.objectCount}} shapes next? You can change this before starting.</p><p v-if="saved">Observation saved on this device.</p></div>
    <MemoryGardenRoundShare :round="round.conditions" :result="result" />
    <div v-if="pending&&round.saveEligible" class="memory-save"><label class="memory-consent"><input type="checkbox" v-model="consent"> Save my result, challenge settings, approximate timing and any chosen context in my local profile.</label><button class="primary" :disabled="!consent" @click="save">Save observation</button></div>
    <p v-else-if="pending" class="widget-meta">The browser timing differed too much from the planned interval. This round can be enjoyed but not saved as measurement evidence.</p>

    <div class="memory-actions"><button :class="pending?'secondary':'primary'" @click="reset()">{{pending?'Discard and play again':'Next round'}}</button><button v-if="suggestion.reason!=='same'" class="secondary" @click="reset(true)">Try {{suggestion.objectCount}} shapes</button><button class="text-button" @click="done">{{pending?'Discard and leave':'Done'}}</button></div>
   </template>
  </template>
 </section>
</template>
