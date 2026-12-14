<script setup>
import {computed,nextTick,onMounted,onBeforeUnmount,ref} from 'vue'
import {memoryLoadLimit} from '../application/assessment-games.js'
import MemoryGardenRoundShare from './MemoryGardenRoundShare.vue'
import {useActivityGuard} from '../experience/use-activity-guard.js'
const props=defineProps({execute:{type:Function,required:true}})
const emit=defineEmits(['done'])
const grid=ref(4),load=ref(4),exposure=ref(4000),phase=ref('setup'),round=ref(null),selected=ref([]),result=ref(null),suggestion=ref(null),error=ref(''),heading=ref(null),firstCell=ref(null),specification=ref(null)
const loadNotice=ref('')
const loadLimit=computed(()=>memoryLoadLimit(grid.value))
function setGrid(event){
 grid.value=Number(event.target.value)
 const previous=load.value
 load.value=Math.min(load.value,loadLimit.value)
 loadNotice.value=previous===load.value?'':`This grid fits up to ${load.value} shapes. The count was adjusted.`
}
const active=computed(()=>phase.value==='show'||phase.value==='recall')
useActivityGuard(()=>active.value?{kind:'task',label:'Memory Garden'}:null)
let timer=null,frame=null
const size=computed(()=>round.value?.gridSize??grid.value)
const cells=computed(()=>Array.from({length:size.value**2},(_,i)=>i))
const shown=i=>phase.value==='show'&&round.value?.targetCells.includes(i)
const chosen=i=>selected.value.includes(i)
const focusHeading=()=>nextTick(()=>heading.value?.focus({preventScroll:true}))
function clearTiming(){if(timer!==null)clearTimeout(timer);if(frame!==null)cancelAnimationFrame(frame);timer=frame=null}
function start(){
 clearTiming();error.value='';loadNotice.value='';result.value=null;suggestion.value=null;selected.value=[]
 try{
  const seed=crypto.getRandomValues(new Uint32Array(1))[0]
  round.value=props.execute('game.memory-garden.generate',{request:{gridSize:grid.value,objectCount:load.value,exposureMs:exposure.value,seed}})
  phase.value='show'
  // Presentation is best effort. No timing observation is saved in this slice.
  frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(()=>{frame=null;timer=setTimeout(()=>{timer=null;if(document.hidden){interrupt();return}phase.value='recall';nextTick(()=>firstCell.value?.focus({preventScroll:true}))},round.value.exposureMs)})})
  focusHeading()
 }catch(e){phase.value='setup';error.value=e.message}
}
function toggle(i){if(phase.value!=='recall')return;selected.value=chosen(i)?selected.value.filter(x=>x!==i):[...selected.value,i]}
function finish(){
 if(phase.value!=='recall')return
 try{
  const r=props.execute('game.memory-garden.score',{round:{cellCount:round.value.gridSize**2,targetCells:round.value.targetCells,selectedCells:selected.value}})
  if(r.status!=='scored')throw Error('Round could not be scored')
  result.value=r
  suggestion.value=props.execute('game.memory-garden.next-load',{request:{objectCount:r.targets,hits:r.hits,falseSelections:r.falseSelections,misses:r.misses,gridSize:round.value.gridSize}})
  phase.value='result';error.value='';focusHeading()
 }catch(e){error.value=e.message}
}
function reset(useSuggestion=false){clearTiming();if(useSuggestion&&suggestion.value)load.value=suggestion.value.objectCount;phase.value='setup';round.value=null;selected.value=[];result.value=null;suggestion.value=null;focusHeading()}
function interrupt(){if(active.value){reset();error.value='The round was interrupted. Start a fresh round when you are ready.'}}
function onVisibility(){if(document.hidden)interrupt()}
onMounted(()=>{document.addEventListener('visibilitychange',onVisibility);window.addEventListener('blur',interrupt);try{specification.value=props.execute('game.describe-measurement',{request:{family:'memory-garden'}})}catch(e){error.value=e.message}focusHeading()})
onBeforeUnmount(()=>{clearTiming();document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('blur',interrupt)})
</script>
<template>
 <section class="workspace-view memory-garden" aria-label="Memory Garden">
  <header class="page-intro"><h1 ref="heading" tabindex="-1">Memory Garden</h1><p v-if="phase==='setup'">Remember where the shapes appear, then put them back.</p><p v-else-if="phase==='show'">Remember the marked squares.</p><p v-else-if="phase==='recall'">Choose the squares where you saw a shape.</p></header>
  <p v-if="error" role="alert">{{error}}</p>
  <template v-if="phase==='setup'">
   <div class="memory-settings">
    <label>Grid size <select :value="grid" @change="setGrid"><option :value="3">3 × 3</option><option :value="4">4 × 4</option><option :value="5">5 × 5</option></select></label>
    <label>Shapes to remember <select v-model.number="load" @change="loadNotice=''"><option v-for="n in loadLimit-1" :key="n" :value="n+1">{{n+1}}</option></select></label>
    <label>Viewing time <select v-model.number="exposure"><option v-for="n in 7" :key="n" :value="(n+1)*1000">{{n+1}} seconds</option></select></label>
   </div>
   <p v-if="loadNotice" role="status" class="widget-meta">{{loadNotice}}</p>
   <div class="memory-actions"><button class="primary" @click="start">Start round</button><button class="secondary" @click="emit('done')">Back to Today</button></div>
   <p class="widget-meta">This first version is for practice and exploration. Nothing is saved to your profile. There is no time limit for choosing squares.</p>
   <details v-if="specification" class="participant-disclosure"><summary>What does this activity explore?</summary><p>Spatial recall under a chosen viewing time and memory load. Visual discrimination, attention, familiarity and input can affect the result. This is not a validated memory score. Auditory and other equivalent-access protocols still need to be developed and tested.</p></details>
  </template>
  <template v-else-if="active||phase==='result'">
   <div class="memory-grid" :style="{'--memory-columns':size}" :aria-label="phase==='show'?'Pattern to remember':phase==='result'?'Round result':'Choose remembered squares'">
    <template v-for="i in cells" :key="i">
     <button v-if="phase==='recall'" :ref="el=>{if(i===0)firstCell=el}" type="button" class="memory-cell" :class="{marked:chosen(i)}" :aria-label="'Row '+(Math.floor(i/size)+1)+', column '+(i%size+1)" :aria-pressed="chosen(i)" @click="toggle(i)"><span v-if="chosen(i)" class="memory-shape" aria-hidden="true">◆</span></button>
     <div v-else class="memory-cell" :class="{marked:shown(i)||(phase==='result'&&round.targetCells.includes(i)),wrong:phase==='result'&&chosen(i)&&!round.targetCells.includes(i),missed:phase==='result'&&!chosen(i)&&round.targetCells.includes(i)}" aria-hidden="true"><span v-if="shown(i)||(phase==='result'&&round.targetCells.includes(i))" class="memory-shape">◆</span><span v-else-if="phase==='result'&&chosen(i)">×</span></div>
    </template>
   </div>
   <template v-if="phase==='show'"><p class="widget-meta">The pattern will disappear automatically.</p><button class="secondary" @click="reset()">Cancel round</button></template>
   <template v-else-if="phase==='recall'"><p>{{selected.length}} selected · {{round.objectCount}} to remember</p><div class="memory-actions"><button class="primary" @click="finish">Check my answer</button><button class="secondary" @click="reset()">Cancel round</button></div></template>
   <template v-else>
    <div role="status" class="memory-result"><h2>{{result.hits}} of {{result.targets}} remembered</h2><p>{{result.falseSelections}} extra · {{result.misses}} missed. This is the result of one round, not a memory assessment.</p><p v-if="suggestion.reason!=='same'">Try {{suggestion.objectCount}} shapes next? You can change this before starting.</p></div>
    <MemoryGardenRoundShare :round="round" :result="result" />
    <div class="memory-actions"><button class="primary" @click="reset()">Next round</button><button v-if="suggestion.reason!=='same'" class="secondary" @click="reset(true)">Try {{suggestion.objectCount}} shapes</button><button class="text-button" @click="emit('done')">Done</button></div>
   </template>
  </template>
 </section>
</template>
