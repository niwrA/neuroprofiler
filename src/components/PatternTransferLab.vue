<script setup>
import {nextTick,onBeforeUnmount,onMounted,ref} from 'vue'
import {useActivityGuard} from '../experience/use-activity-guard.js'
import ActivityNotice from './ActivityNotice.vue'
import PatternTransferPair from './PatternTransferPair.vue'
const props=defineProps({execute:{type:Function,required:true}})
const emit=defineEmits(['done'])
const run=ref(null),selected=ref(''),heading=ref(null),error=ref(''),notice=ref('')
const labels={discover:'Find the rule',apply:'Use the stated rule',transfer:'Recognize it on routes'}
useActivityGuard(()=>run.value&&run.value.phase!=='complete'?{kind:'task',label:'Pattern Rule Lab'}:null)

function focus(){nextTick(()=>heading.value?.focus())}
function invoke(action,payload={}){
 try{error.value='';return props.execute('game.pattern-transfer.'+action,payload)}
 catch(e){error.value=e.message;return null}
}
function present(next){
 if(!next)return
 run.value=next
 selected.value=''
 notice.value=''
 focus()
}
function submit(){
 if(!run.value||!selected.value)return
 present(invoke('answer',{token:run.value.token,response:selected.value}))
}
function next(){
 if(run.value)present(invoke('continue',{token:run.value.token}))
}
function reset(message=''){
 if(run.value&&!invoke('cancel',{token:run.value.token,confirmed:true}))return false
 run.value=null
 selected.value=''
 notice.value=message
 return true
}
function start(){
 if(reset())present(invoke('start',{confirmed:true}))
}
function discard(){
 if(reset('Round discarded. Nothing was saved.'))focus()
}
function done(){
 if(reset())emit('done')
}
function onVisibility(){
 if(document.hidden&&run.value&&run.value.phase!=='complete')discard()
}
onMounted(()=>{focus();document.addEventListener('visibilitychange',onVisibility)})
onBeforeUnmount(()=>{
 document.removeEventListener('visibilitychange',onVisibility)
 if(run.value)try{props.execute('game.pattern-transfer.cancel',{token:run.value.token,confirmed:true})}catch{}
})
</script>
<template>
 <section class="workspace-view pattern-task pattern-lab" aria-label="Pattern Rule Lab">
  <header class="page-intro"><h1>Pattern Rule Lab</h1></header>
  <div v-if="!run" class="dashboard-widget">
   <h2 tabindex="-1" ref="heading">One rule, three ways to try it</h2>
   <p>Find the rule in examples, try it on new cards, then see whether it still works on routes. There is no time limit. You’ll see feedback at the end; your answers are not saved.</p>
   <div class="pattern-lab-actions">
    <button class="primary" @click="start">Start a round</button>
    <button class="secondary" @click="done">Back to pattern activities</button>
   </div>
  </div>
  <div v-else class="dashboard-widget pattern-stage" :data-pattern-lab-phase="run.phase">
   <h2 tabindex="-1" ref="heading">{{run.title}}</h2>
   <p v-if="run.question" class="widget-meta">Card {{run.question}} of {{run.total}}</p>
   <template v-if="run.phase==='discover'">
    <p>Which rule explains all four examples?</p>
    <div class="pattern-examples">
     <article v-for="(sample,i) in run.examples" :key="i" class="pattern-example">
      <span class="pattern-tag" :data-match="sample.match">{{sample.match?'Matches':'Does not match'}}</span>
      <PatternTransferPair :pair="sample.pair" />
     </article>
    </div>
   </template>
   <template v-else-if="run.phase==='instruction'">
    <p>Use this rule on the new cards: <strong>{{run.ruleLabel}}</strong>.</p>
    <button class="primary" @click="next">Continue to new cards</button>
   </template>
   <template v-else-if="run.phase==='apply'">
    <p class="pattern-current-rule">Rule: <strong>{{run.ruleLabel}}</strong>.</p>
    <PatternTransferPair :pair="run.pair" />
   </template>
   <template v-else-if="run.phase==='transition'">
    <p>The cards now show two routes rather than two groups of symbols. Compare direction instead of symbol and distance instead of number. Use the same relation as before.</p>
    <button class="primary" @click="next">Continue to routes</button>
   </template>
   <template v-else-if="run.phase==='transfer'">
    <p>Do these routes match the relation from the previous cards?</p>
    <PatternTransferPair :pair="run.pair" />
   </template>
   <template v-else>
    <dl class="pattern-lab-results">
     <template v-for="(label,phase) in labels" :key="phase">
      <dt>{{label}}</dt>
      <dd>{{run.summary[phase].correct}} of {{run.summary[phase].total}} correct<span v-if="run.summary[phase].unsure"> · {{run.summary[phase].unsure}} not sure</span></dd>
     </template>
    </dl>
    <p>The card rule was <strong>{{run.ruleLabel}}</strong>. On routes this was <strong>{{run.routeRuleLabel}}</strong>.</p>
    <p class="widget-meta">These are results from one exploratory round, not a diagnosis or an ability score. Nothing was saved.</p>
    <div class="pattern-lab-actions">
     <button class="primary" @click="start">Try a fresh round</button>
     <button class="secondary" @click="done">Back to pattern activities</button>
    </div>
   </template>
   <form v-if="run.choices" class="pattern-answer" @submit.prevent="submit">
    <fieldset><legend>Choose an answer</legend>
     <label v-for="choice in run.choices" :key="choice.id" :class="{selected:selected===choice.id}">
      <input type="radio" name="pattern-lab-answer" v-model="selected" :value="choice.id" /> {{choice.label}}
     </label>
    </fieldset>
    <button type="submit" class="primary" :disabled="!selected">Submit answer</button>
   </form>
   <div v-if="run.phase!=='complete'" class="pattern-lab-actions"><button class="text-button" @click="discard">Discard round</button></div>
  </div>
  <ActivityNotice :error="error" :message="notice" />
 </section>
</template>
<style scoped>
.pattern-lab-actions {display:flex;flex-wrap:wrap;gap:.55rem;margin-top:.85rem}
.pattern-lab-results {display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:.15rem .8rem;margin-block:1rem}
.pattern-lab-results dt {font-weight:650;grid-column:1}
.pattern-lab-results dd {margin:0;grid-column:2}
@media (max-width:440px) {
 .pattern-lab-results {grid-template-columns:1fr}
 .pattern-lab-results dd {grid-column:1;margin-bottom:.6rem}
}
</style>
