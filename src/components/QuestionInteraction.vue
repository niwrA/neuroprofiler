<script setup>
import {ref,watch,nextTick,onMounted} from 'vue'
const props=defineProps({item:{type:Object,required:true},instruction:{type:String,required:true},settingDescription:{type:String,default:null},final:{type:Boolean,default:false},selected:{type:Number,default:null}})
const heading=ref(null)
const focusItem=async()=>{await nextTick();heading.value?.focus()}
onMounted(focusItem)
watch(()=>props.item.id,focusItem)
const emit=defineEmits(['answer'])
</script>
<template>
 <div class="question-interaction">
  <h2 ref="heading" tabindex="-1">{{ item.text }}</h2>
  <slot />
  <p><b v-if="settingDescription">Picture this in your setting: {{ settingDescription }}. </b>{{ instruction }}</p>
  <p v-if="final" class="assessment-note">The last answer will ask you to confirm saving the completed questionnaire.</p>
  <div class="answer-scale">
   <button v-for="(option,index) in item.options" :key="option.value" type="button" :aria-pressed="selected===option.value" @click="emit('answer',option.value)">
    <span aria-hidden="true">{{ String.fromCharCode(65+index) }}</span><b>{{ option.label }}</b><small>{{ option.detail }}</small>
   </button>
  </div>
 </div>
</template>
