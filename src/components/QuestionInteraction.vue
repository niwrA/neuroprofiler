<script setup>
defineProps({item:{type:Object,required:true},instruction:{type:String,required:true},settingDescription:{type:String,default:null},final:{type:Boolean,default:false}})
const emit=defineEmits(['answer'])
</script>
<template>
 <div class="question-interaction">
  <h2>{{ item.text }}</h2>
  <slot />
  <p><b v-if="settingDescription">Picture this in your setting: {{ settingDescription }}. </b>{{ instruction }}</p>
  <p v-if="final" class="assessment-note">The last answer will ask you to confirm saving the completed questionnaire.</p>
  <div class="answer-scale">
   <button v-for="(option,index) in item.options" :key="option.value" type="button" @click="emit('answer',option.value)">
    <span aria-hidden="true">{{ String.fromCharCode(65+index) }}</span><b>{{ option.label }}</b><small>{{ option.detail }}</small>
   </button>
  </div>
 </div>
</template>
