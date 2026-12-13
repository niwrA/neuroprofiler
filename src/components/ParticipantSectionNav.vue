<script setup>
defineProps({items:{type:Array,required:true},modelValue:{type:String,required:true},label:{type:String,required:true}})
const emit=defineEmits(['update:modelValue'])
</script>
<template>
 <nav class="participant-section-nav" :aria-label="label">
  <button v-for="item in items" :key="item.id" type="button" :aria-pressed="item.id===modelValue" :class="{active:item.id===modelValue}" @click="emit('update:modelValue',item.id)">{{item.label}}</button>
 </nav>
</template>
