<script setup>
import {computed,reactive} from 'vue'
const props=defineProps({execute:{type:Function,required:true},onboarding:Boolean})
const definition=props.execute('profile.context-setup')
const contextIntakeFields=definition.fields
const emit=defineEmits(['save'])
const draft=reactive({...definition.intake})
const count=computed(()=>props.execute('profile.preview-contexts',{intake:{...draft}}).count)
</script>
<template>
 <section class="context-setup-view">
  <div class="page-intro"><p class="eyebrow">{{onboarding?'Step 1 of 2 · Optional setup':'Context setup'}}</p><h1>About your everyday life</h1><p>Choose the settings that apply to you. We use broad categories, not names, schools, employers or addresses.</p></div>
  <form @submit.prevent="emit('save',{...draft})"><div class="context-intake-grid"><label v-for="field in contextIntakeFields" :key="field.id"><span :id="'intake-label-'+field.id">{{ field.label }}</span><select :aria-labelledby="'intake-label-'+field.id" v-model="draft[field.id]"><option v-for="option in field.options" :key="option[0]" :value="option[0]">{{ option[1] }}</option></select></label></div>
  <div class="setup-summary"><div><span class="section-kicker">Your settings</span><h2 aria-live="polite">{{ count }} settings available</h2><p>You can change these choices later. Questions about each setting are kept separate.</p></div><button class="primary large" type="submit">{{onboarding?'Save & continue to initial questions →':'Save settings'}}</button></div></form>
 </section>
</template>
