<script setup>
import {computed,nextTick,onMounted,onBeforeUnmount,ref} from 'vue'
import {useActivityGuard} from '../experience/use-activity-guard.js'
const props=defineProps({execute:{type:Function,required:true}})
const emit=defineEmits(['done'])
const targetCount=ref(6),windowMs=ref(1800),size=ref('large'),phase=ref('setup'),index=ref(0),challenge=ref(null),result=ref(null),error=ref(''),heading=ref(null),catchButton=ref(null),pressed=ref(false)
const playing=computed(()=>['waiting','signal','gap'].includes(phase.value))
const trial=computed(()=>challenge.value?.trials[index.value])
useActivityGuard(()=>playing.value?{kind:'task',label:'Fireflies'}:null)
let timer=null,frame=null,phaseStart=0,firstResponse=null,observations=[],generation=0
function clear(){generation++;if(timer!==null)clearTimeout(timer);if(frame!==null)cancelAnimationFrame(frame);timer=frame=null}
const focusHeading=()=>nextTick(()=>heading.value?.focus({preventScroll:true}))
function stop(message=''){clear();phase.value='setup';challenge.value=null;result.value=null;observations=[];error.value=message;focusHeading()}
function interrupt(){if(playing.value)stop('The round was interrupted. Start again whenever you are ready.')}
function visibility(){if(document.hidden)interrupt()}
function schedule(ms,fn){
 const token=generation,start=performance.now()
 timer=setTimeout(()=>{timer=null;if(token!==generation)return;if(document.hidden||performance.now()-start>ms+500){interrupt();return}fn()},ms)
}
function beginTrial(){
 phase.value='waiting';firstResponse=null;pressed.value=false;phaseStart=performance.now()
 schedule(trial.value.waitMs,()=>{
  phase.value='signal';phaseStart=performance.now()
  schedule(challenge.value.settings.windowMs,()=>{
   phase.value='gap'
   schedule(250,finishTrial)
  })
 })
}
function finishTrial(){
 try{
  observations.push(props.execute('game.fireflies.classify',{request:{target:trial.value.target,windowMs:challenge.value.settings.windowMs,firstResponse}}))
  if(index.value+1===challenge.value.trials.length){
   const scored=props.execute('game.fireflies.score',{trialSet:{trials:observations}})
   if(scored.status!=='scored')throw Error('Round could not be scored')
   result.value=scored;clear();phase.value='result';focusHeading()
  }else{index.value++;beginTrial()}
 }catch(e){stop(e.message)}
}
async function start(){
 clear();error.value='';result.value=null;observations=[];index.value=0
 try{
  challenge.value=props.execute('game.fireflies.generate',{settings:{seed:crypto.getRandomValues(new Uint32Array(1))[0],targetCount:targetCount.value,windowMs:windowMs.value,size:size.value}})
  phase.value='waiting';pressed.value=false;firstResponse=null
  await nextTick();catchButton.value?.focus({preventScroll:true})
  const token=generation
  frame=requestAnimationFrame(()=>{frame=null;if(token===generation&&playing.value)beginTrial()})
 }catch(e){stop(e.message)}
}
function respond(){
 if(!playing.value||firstResponse!==null||frame!==null)return
 firstResponse={phase:phase.value==='waiting'?'waiting':'signal',elapsedMs:Math.max(0,performance.now()-phaseStart)}
 pressed.value=true
}
function onKey(event){if(event.repeat){event.preventDefault();return}if(event.key===' '||event.key==='Enter'){event.preventDefault();respond()}}
onMounted(()=>{document.addEventListener('visibilitychange',visibility);window.addEventListener('blur',interrupt);focusHeading()})
onBeforeUnmount(()=>{clear();document.removeEventListener('visibilitychange',visibility);window.removeEventListener('blur',interrupt)})
</script>
<template>
 <section class="workspace-view fireflies" aria-label="Fireflies">
  <header class="page-intro"><h1 ref="heading" tabindex="-1">Fireflies</h1><p v-if="phase==='setup'">Catch the circles. Leave the diamonds alone.</p></header>
  <p v-if="error" role="alert">{{error}}</p>
  <template v-if="phase==='setup'">
   <div class="fly-example"><span><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="20" fill="currentColor"/></svg> Catch</span><span><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 10 54 32 32 54 10 32Z" fill="none" stroke="currentColor" stroke-width="4"/></svg> Leave alone</span></div>
   <div class="memory-settings">
    <label>Time to respond <select v-model.number="windowMs"><option :value="800">0.8 seconds</option><option :value="1200">1.2 seconds</option><option :value="1800">1.8 seconds</option><option :value="2500">2.5 seconds</option></select></label>
    <label>Circles per round <select v-model.number="targetCount"><option :value="4">4 of 12</option><option :value="6">6 of 12</option><option :value="8">8 of 12</option></select></label>
    <label>Shape size <select v-model="size"><option value="standard">Standard</option><option value="large">Large</option></select></label>
   </div>
   <p class="widget-meta">Use the Catch button, Space or Enter. A round lasts about half a minute. You can stop whenever you like. Nothing is saved.</p>
   <div class="memory-actions"><button class="primary" @click="start">Start round</button><button class="secondary" @click="emit('done')">Back to Today</button></div>
   <details class="participant-disclosure"><summary>What does this activity explore?</summary><p>Responding to a target and withholding a response to a different shape. Vision, input method, attention, familiarity and browser/device timing affect performance. This is a timed visual activity, not a validated attention or response-speed test. An untimed or nonvisual alternative still needs development.</p></details>
  </template>
  <template v-else-if="playing">
   <div class="fly-progress"><span>Round {{index+1}} / 12</span><span>Catch circles only</span></div>
   <div class="fly-stage" :data-phase="phase" :data-trial="index+1" :data-shape="phase==='signal'?(trial.target?'circle':'diamond'):'none'" aria-hidden="true">
    <svg v-if="phase==='signal'" viewBox="0 0 100 100" :class="['fly-stimulus',challenge.settings.size]"><circle v-if="trial.target" cx="50" cy="50" r="31" fill="currentColor"/><path v-else d="M50 14 86 50 50 86 14 50Z" fill="none" stroke="currentColor" stroke-width="6"/></svg><span v-else class="fly-wait">+</span>
   </div>
   <button ref="catchButton" type="button" class="primary fly-catch" @click="respond" @keydown="onKey">Catch</button>
   <p class="widget-meta">Press once per shape. Wait for the next one.</p>
   <button class="secondary" @click="stop()">Cancel round</button>
  </template>
  <template v-else-if="phase==='result'">
   <div class="fly-results" role="status"><h2>{{result.hits}} of {{result.targetTrials}} circles caught</h2><p>{{result.correctWithholds}} of {{result.nonTargetTrials}} diamonds left alone.</p><p>{{result.misses}} missed circles · {{result.falseAlarms}} diamond responses · {{result.earlyResponses}} early · {{result.lateResponses}} late.</p><details v-if="result.correctLatencyMs.length"><summary>Response intervals</summary><p>{{result.correctLatencyMs.map(ms=>Math.round(ms)+' ms').join(' · ')}} (browser estimates for caught circles).</p></details></div>
   <p class="widget-meta">A single round under your chosen conditions. Early and late responses are counted separately from misses and incorrect catches. No ability score or retained result.</p>
   <div class="memory-actions"><button class="primary" @click="stop()">Play again</button><button class="secondary" @click="emit('done')">Done</button></div>
  </template>
 </section>
</template>
