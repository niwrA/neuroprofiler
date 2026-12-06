<script setup>
import {computed,reactive,ref,watch,nextTick,onBeforeUnmount} from 'vue'
import QuestionInteraction from './QuestionInteraction.vue'
import {CONDITION_FIELDS,emptyConditions} from '../experience/assessment-presentation.js'
const props=defineProps({session:{type:Object,required:true},error:String,historyCount:Number})
const emit=defineEmits(['answer','previous','finish','leave','conditions'])
const contextual=computed(()=>props.session.contextId!=='self')
const conditions=reactive(emptyConditions())
const assessment=ref(null)
const total=computed(()=>props.session.instrument.items.length)
const position=computed(()=>props.session.index+1)
const direction=ref('initial')
// A brief interaction guard is independent of animation and remains in reduced-motion mode.
const answerLocked=ref(false)
const ANSWER_GUARD_MS=350
let guardTimer
function guardAnswers(){
 answerLocked.value=true
 clearTimeout(guardTimer)
 guardTimer=setTimeout(()=>{answerLocked.value=false},ANSWER_GUARD_MS)
}
onBeforeUnmount(()=>clearTimeout(guardTimer))
// Bind the response to the item that was actually displayed, not the next session item.
function submitAnswer(response){
 if(answerLocked.value||response.itemId!==props.session.item.id)return
 guardAnswers()
 emit('answer',{sessionId:props.session.id,...response})
}
// Derive movement from actual session progression, not the clicked control.
watch(()=>props.session.index,(next,previous)=>{
 direction.value=next>previous?'forward':'backward'
 guardAnswers()
},{flush:'sync'})
watch(()=>props.session.item.id,async()=>{
 await nextTick()
 const section=assessment.value
 if(!section)return
 const topbar=document.querySelector('.topbar')?.getBoundingClientRect().bottom??0
 if(section.getBoundingClientRect().top<topbar-2)section.scrollIntoView({block:'start',behavior:'instant'})
})
function update(field,value){conditions[field]=value;emit('conditions',{...conditions})}
</script>
<template>
 <section ref="assessment" class="assessment-view" :class="{'context-question-view':contextual}">
  <header class="assessment-toolbar">
   <div class="assessment-top">
    <button class="back-link assessment-leave" @click="emit('leave')">← Leave without saving</button>
    <div class="assessment-position"><span role="status">{{ session.instrument.contextLabel }} · {{ position }} of {{ total }}</span><small>{{ session.answeredCount }} answered</small></div>
    <button class="text-button assessment-previous" :disabled="session.index===0" @click="emit('previous')">← Previous question</button>
   </div>
   <div class="progress" role="progressbar" aria-label="Question position" :aria-valuenow="position" :aria-valuemin="1" :aria-valuemax="total"><i :style="{width:position/total*100+'%'}"></i></div>
  </header>
  <div class="question-panel">
   <div :key="session.item.id" class="assessment-step" :data-direction="direction">
   <div class="question-meta">{{ session.item.label }} · {{ session.instrument.contextLabel }}</div>
   <QuestionInteraction :item="session.item" :instruction="session.instrument.instruction" :setting-description="contextual?session.instrument.settingDescription:undefined" :final="session.index===session.instrument.items.length-1" :selected="session.currentAnswer" :locked="answerLocked" @answer="submitAnswer">
    <details v-if="contextual&&session.index===0" class="assessment-conditions">
     <summary>Optional current conditions <span>· {{ Object.values(conditions).filter(v=>v!=='unknown').length }} specified</span></summary>
     <div class="research-fields">
      <p>These describe conditions when answering, not necessarily throughout the six-month recall period. Unknown is fine.</p>
      <label v-for="field in CONDITION_FIELDS" :key="field.id">{{ field.label }}<select :value="conditions[field.id]" @change="update(field.id,$event.target.value)"><option value="unknown">Not specified</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
     </div>
    </details>
   </QuestionInteraction>
   </div>
   <p v-if="error" role="alert">{{ error }}</p>
   <button v-if="session.status==='ready'" class="primary" @click="emit('finish')">Save completed questionnaire</button>
  </div>
  <p v-if="contextual&&historyCount" class="assessment-note">Repeated recorded answers in this context: {{ historyCount }} constructs. These are descriptive reports, not evidence of a cause.</p>
  <p class="assessment-note">These scenarios measure retrospective self-perception. They remain descriptive, non-diagnostic and not yet psychometrically validated.</p>
 </section>
</template>
