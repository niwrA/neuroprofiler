<script setup>
import {computed,reactive} from 'vue'
import QuestionInteraction from './QuestionInteraction.vue'
import {CONDITION_FIELDS,emptyConditions} from '../experience/assessment-presentation.js'
const props=defineProps({session:{type:Object,required:true},error:String,historyCount:Number})
const emit=defineEmits(['answer','previous','finish','leave','conditions'])
const contextual=computed(()=>props.session.contextId!=='self')
const conditions=reactive(emptyConditions())
function update(field,value){conditions[field]=value;emit('conditions',{...conditions})}
</script>
<template>
 <section class="assessment-view" :class="{'context-question-view':contextual}">
  <div class="assessment-top"><button class="back-link" @click="emit('leave')">← Leave without saving</button><span>{{ session.instrument.contextLabel }} · {{ session.index+1 }} of {{ session.instrument.items.length }}</span></div>
  <div class="progress" role="progressbar" aria-label="Question position" :aria-valuenow="session.index+1" :aria-valuemin="1" :aria-valuemax="session.instrument.items.length"><i :style="{width:(session.index+1)/session.instrument.items.length*100+'%'}"></i></div>
  <div class="question-panel">
   <div class="question-meta">{{ session.item.label }} · {{ session.instrument.contextLabel }}</div>
   <QuestionInteraction :item="session.item" :instruction="session.instrument.instruction" :setting-description="contextual?session.instrument.settingDescription:undefined" :final="session.index===session.instrument.items.length-1" :selected="session.currentAnswer" @answer="emit('answer',$event)">
    <div v-if="contextual&&session.index===0" class="assessment-note research-fields">
     <b>Optional current conditions</b><p>These describe conditions when answering, not necessarily throughout the six-month recall period. Unknown is fine.</p>
     <label v-for="field in CONDITION_FIELDS" :key="field.id">{{ field.label }}<select :value="conditions[field.id]" @change="update(field.id,$event.target.value)"><option value="unknown">Not specified</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
    </div>
   </QuestionInteraction>
   <p v-if="error" role="alert">{{ error }}</p>
   <button v-if="session.status==='ready'" class="primary" @click="emit('finish')">Save completed questionnaire</button>
   <button v-if="session.index>0" class="text-button previous" @click="emit('previous')">← Previous question</button>
  </div>
  <p v-if="contextual&&historyCount" class="assessment-note">Repeated recorded answers in this context: {{ historyCount }} constructs. These are descriptive reports, not evidence of a cause.</p>
  <p class="assessment-note">These scenarios measure retrospective self-perception. They remain descriptive, non-diagnostic and not yet psychometrically validated.</p>
 </section>
</template>
