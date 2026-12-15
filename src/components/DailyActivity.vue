<script setup>
import {ref,onMounted} from 'vue'
const props=defineProps({mode:String,execute:{type:Function,required:true}})
const emit=defineEmits(['close','memory','fireflies'])
const heading=ref(null),catalog=ref(null),error=ref(''),feedback=ref(null),answer=ref(null),selected=ref('')
onMounted(()=>{try{catalog.value=props.execute('daily.catalog');heading.value?.focus({preventScroll:true})}catch(e){error.value=e.message}})
function solve(id){try{feedback.value=props.execute('daily.answer-puzzle',{puzzleId:catalog.value.puzzle.id,choiceId:id});selected.value=id;error.value=''}catch(e){error.value=e.message}}
function question(id){try{answer.value=props.execute('daily.question',{id});error.value=''}catch(e){error.value=e.message}}
</script>
<template>
 <section class="dashboard-widget daily-activity" aria-label="Daily activity">
  <header class="daily-activity-header"><h2 ref="heading" tabindex="-1">{{mode==='tip'?'A small idea':mode==='game'?'A quick puzzle':'Practical questions'}}</h2><button class="text-button" @click="emit('close')">Close</button></header>
  <p v-if="error" role="alert">{{error}}</p>
  <template v-if="catalog">
   <template v-if="mode==='tip'"><h3>{{catalog.tip.title}}</h3><p>{{catalog.tip.text}}</p><small>General idea, not a personalized recommendation.</small></template>
   <template v-else-if="mode==='game'"><button class="discovery-choice" @click="emit('memory')"><span><strong>Memory Garden</strong><small>Remember a pattern of shapes. Choose your own challenge.</small></span><span aria-hidden="true">→</span></button><button class="discovery-choice" @click="emit('fireflies')"><span><strong>Fireflies</strong><small>Catch the circles and leave the diamonds alone.</small></span><span aria-hidden="true">→</span></button><h3>Today's logic puzzle</h3><p>{{catalog.puzzle.prompt}}</p><div class="daily-answer-list"><button v-for="c in catalog.puzzle.choices" :key="c.id" class="secondary" :aria-pressed="selected===c.id" @click="solve(c.id)">{{c.label}}</button></div><div v-if="feedback" role="status"><strong>{{feedback.correct?'That is correct.':'Not quite — here is the explanation.'}}</strong><p>{{feedback.explanation}}</p></div><small>Untimed, just for fun. Answers are not saved or used to estimate ability.</small></template>
   <template v-else><p>Choose a question to explore. These are curated general suggestions, not AI-generated or based on your profile.</p><div class="daily-answer-list"><button v-for="q in catalog.questions" :key="q.id" class="secondary" :aria-pressed="answer?.id===q.id" @click="question(q.id)">{{q.label}}</button></div><div v-if="answer" role="status"><h3>{{answer.title}}</h3><p>{{answer.text}}</p></div></template>
  </template>
 </section>
</template>
