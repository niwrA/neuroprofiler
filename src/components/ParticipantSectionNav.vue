<script setup>
import {nextTick} from 'vue'
const props=defineProps({items:{type:Array,required:true},modelValue:{type:String,required:true},label:{type:String,required:true}})
const emit=defineEmits(['update:modelValue'])
async function select(event){
 const element=event.currentTarget
 emit('update:modelValue',element.value)
 // A parent may refuse navigation while an activity is unfinished.
 await nextTick()
 element.value=props.modelValue
}
</script>
<template>
 <nav class="participant-section-nav" :aria-label="label">
  <div class="section-nav-buttons">
   <button v-for="item in items" :key="item.id" type="button" :aria-pressed="item.id===modelValue" :class="{active:item.id===modelValue}" @click="emit('update:modelValue',item.id)">{{item.label}}</button>
  </div>
  <select class="section-nav-select" :aria-label="label" :value="modelValue" @change="select">
   <option v-for="item in items" :key="item.id" :value="item.id">{{item.label}}</option>
  </select>
 </nav>
</template>
