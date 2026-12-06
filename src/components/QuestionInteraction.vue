<script setup>
import {ref,watch,nextTick,onMounted} from 'vue'
const props=defineProps({item:{type:Object,required:true},instruction:{type:String,required:true},settingDescription:{type:String,default:null},final:{type:Boolean,default:false},selected:{type:Number,default:null},locked:{type:Boolean,default:false}})
const heading=ref(null)
const focusItem=async()=>{await nextTick();heading.value?.focus({preventScroll:true})}
onMounted(focusItem)
watch(()=>props.item.id,focusItem)
const emit=defineEmits(['answer'])
function choose(value,event){
 // Multi-click gestures and repeated keyboard activation must not answer another item.
 if(props.locked||event.detail>1)return
 emit('answer',{itemId:props.item.id,value})
}
function preventRepeat(event){if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault()}
</script>
<template>
 <div class="question-interaction">
  <h2 ref="heading" tabindex="-1">{{ item.text }}</h2>
  <p class="question-instruction"><b v-if="settingDescription">Picture this in your setting: {{ settingDescription }}. </b>{{ instruction }}</p>
  <slot />
  <p class="question-action-hint">{{ final?'Select your final answer to review saving the completed questionnaire.':'Select the answer that fits best to move to the next question.' }}</p>
  <div class="answer-scale">
   <button v-for="(option,index) in item.options" :key="option.value" type="button" :aria-pressed="selected===option.value" :disabled="locked" @keydown="preventRepeat" @click="choose(option.value,$event)">
    <span class="answer-letter" aria-hidden="true">{{ String.fromCharCode(65+index) }}</span><div class="answer-copy"><b>{{ option.label }}</b><small>{{ option.detail }}</small></div>
   </button>
  </div>
 </div>
</template>
