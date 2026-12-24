<script setup>
defineProps({modelValue:{type:Boolean,required:true},descriptionId:{type:String,required:true}})
defineEmits(['update:modelValue'])
</script>
<template>
 <div class="retention-choice">
  <label><input type="checkbox" :checked="modelValue" :aria-describedby="descriptionId" @change="$emit('update:modelValue',$event.target.checked)"> Keep a local start marker</label>
  <p :id="descriptionId">Optional practice history. The start marker contains no answers and stays even if you discard or delete the result. Clear it in Measurement programmes.</p>
 </div>
</template>
<style scoped>
.retention-choice{display:grid;gap:.2rem;margin:.5rem 0;min-width:0}
.retention-choice label{display:flex;align-items:center;gap:.55rem;min-height:44px;margin:0}
.retention-choice input{flex-shrink:0}
.retention-choice p{margin:0;font-size:.95em;line-height:1.45}
</style>
