<script setup>
import {computed} from 'vue'
import {MAX_AWAKE_MINUTES} from '../domain/task-temporal-context.js'
const props=defineProps({modelValue:{type:Object,required:true}})
const emit=defineEmits(['update:modelValue'])
const zone=(()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||null}catch{return null}})()
const selected=computed({get:()=>props.modelValue.zone!==null,set:v=>emit('update:modelValue',{...props.modelValue,zone:v?zone:null})})
function awake(e){
 const input=e.target
 const minutesSinceWaking=input.validity.badInput?NaN:input.value===''?null:input.valueAsNumber
 emit('update:modelValue',{...props.modelValue,minutesSinceWaking})
}
</script>
<template>
 <details class="research-alternative">
  <summary>Optional local time and time awake</summary>
  <p>These details are saved only if you save this task result. Leave either blank if you prefer not to report it. The device timezone is not your verified location.</p>
  <label v-if="zone"><input type="checkbox" v-model="selected"> Use reported device timezone: {{zone}}</label>
  <p v-else>Device timezone unavailable.</p>
  <label>Estimated minutes since you last woke up (optional)
   <input type="number" inputmode="numeric" min="0" :max="MAX_AWAKE_MINUTES" step="1" :value="modelValue.minutesSinceWaking??''" @input="awake">
  </label>
  <p>For example, enter 120 if you woke approximately two hours ago.</p>
 </details>
</template>
