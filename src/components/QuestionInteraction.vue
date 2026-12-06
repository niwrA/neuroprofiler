<script setup>
import {ref,watch,nextTick,onMounted} from 'vue'
const props=defineProps({item:{type:Object,required:true},instruction:{type:String,required:true},settingDescription:{type:String,default:null},final:{type:Boolean,default:false},selected:{type:Number,default:null}})
const heading=ref(null)
const focusItem=async()=>{await nextTick();heading.value?.focus({preventScroll:true})}
onMounted(focusItem)
watch(()=>props.item.id,focusItem)
const emit=defineEmits(['answer'])
</script>
<template>
 <div class="question-interaction">
  <h2 :key="item.id" ref="heading" tabindex="-1" class="question-step-heading">{{ item.text }}</h2>
  <p class="question-instruction"><b v-if="settingDescription">Picture this in your setting: {{ settingDescription }}. </b>{{ instruction }}</p>
  <slot />
  <p class="question-action-hint">{{ final?'Select your final answer to review saving the completed questionnaire.':'Select the answer that fits best to move to the next question.' }}</p>
  <div :key="item.id" class="answer-scale question-step-answers">
   <button v-for="(option,index) in item.options" :key="option.value" type="button" :aria-pressed="selected===option.value" @click="emit('answer',option.value)">
    <span class="answer-letter" aria-hidden="true">{{ String.fromCharCode(65+index) }}</span><div class="answer-copy"><b>{{ option.label }}</b><small>{{ option.detail }}</small></div>
   </button>
  </div>
 </div>
</template>
