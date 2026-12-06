<script setup>
import {ref,onMounted,onBeforeUnmount} from 'vue'
defineProps({label:{type:String,required:true},dialogClass:{type:String,default:'profile-modal'}})
const emit=defineEmits(['close'])
const dialog=ref(null)
let origin=null
onMounted(()=>{origin=document.activeElement;dialog.value.showModal()})
onBeforeUnmount(()=>{dialog.value?.close();if(origin?.isConnected)origin.focus();else document.querySelector('.profile-trigger')?.focus()})
</script>
<template>
 <dialog ref="dialog" :class="['native-modal',dialogClass]" :aria-label="label" @cancel.prevent="emit('close')">
  <button class="close" type="button" aria-label="Close dialog" @click="emit('close')">×</button>
  <slot />
 </dialog>
</template>
