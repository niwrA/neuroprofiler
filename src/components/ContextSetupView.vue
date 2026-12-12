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
  <div class="page-intro"><p class="eyebrow">{{onboarding?'Step 1 of 2 · Optional setup':'Context setup'}}</p><h1>First, describe<br><em>your worlds.</em></h1><p>Only broad categories are requested. They decide which context maps are relevant and help the scenarios resemble your life—without asking for employers, schools, addresses or names.</p></div>
  <form @submit.prevent="emit('save',{...draft})"><div class="context-intake-grid"><label v-for="field in contextIntakeFields" :key="field.id"><span :id="'intake-label-'+field.id">{{ field.label }}</span><select :aria-labelledby="'intake-label-'+field.id" v-model="draft[field.id]"><option v-for="option in field.options" :key="option[0]" :value="option[0]">{{ option[1] }}</option></select></label></div>
  <div class="setup-summary"><div><span class="section-kicker">Your tailored route</span><h2 aria-live="polite">{{ count }} context assessments match this profile</h2><p>You can change this setup later. Each setting is scored separately.</p></div><button class="primary large" type="submit">{{onboarding?'Save & continue to initial questions →':'Save & show first assessment →'}}</button></div></form>
 </section>
</template>
