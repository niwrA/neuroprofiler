<script setup>
import {reactive} from 'vue'
import {defaultInteractionPreferences} from '../application/interaction-preferences.js'
import ModalDialog from './ModalDialog.vue'
const props=defineProps({preferences:{type:Object,required:true},error:String})
const emit=defineEmits(['save','close'])
const draft=reactive({...props.preferences})
</script>
<template>
 <ModalDialog label="Interaction and accessibility settings" @close="emit('close')">
  <h2>Make the interface work for you</h2><p>Choose presentation preferences without declaring a disability. These settings do not alter question wording, response codes or measurement timing.</p>
  <form @submit.prevent="emit('save',{...draft})">
   <label>Text size<select v-model="draft.textSize"><option value="standard">Standard</option><option value="large">Large</option><option value="larger">Larger</option></select></label>
   <label>Reading font<select v-model="draft.readingFont"><option value="default">Default</option><option value="plain">Plain sans-serif with more spacing</option></select></label>
   <label>Contrast<select v-model="draft.contrast"><option value="standard">Standard</option><option value="strong">Stronger contrast</option></select></label>
   <label>Motion<select v-model="draft.motion"><option value="system">Follow device setting</option><option value="reduced">Reduce motion</option></select></label>
   <label>Charts<select v-model="draft.charts"><option value="visual">Visual charts with values</option><option value="text">Text and tables where available</option></select></label>
   <p v-if="error" role="alert">{{ error }}</p>
   <div class="modal-actions"><button class="secondary" type="button" @click="Object.assign(draft,defaultInteractionPreferences())">Reset choices</button><button class="primary" type="submit">Save preferences</button></div>
  </form>
 </ModalDialog>
</template>
