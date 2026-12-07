<script setup>
defineProps({entry:{type:Object,required:true},settingLabel:{type:String,required:true},actions:Boolean,showVersion:Boolean})
const emit=defineEmits(['model','delete'])
</script>
<template>
 <article class="widget-entry exploration-report">
  <h3>{{ entry.topicLabel }}</h3>
  <p class="widget-meta">{{ settingLabel }} · {{ new Date(entry.recordedAt).toLocaleString() }} · previous four weeks<template v-if="showVersion"> · {{ entry.version }}</template></p>
  <dl class="exploration-evaluation"><div><dt>Personal evaluation</dt><dd>{{ entry.appraisalLabel }}</dd></div><div><dt>Preferred next step</dt><dd>{{ entry.goalLabel }}</dd></div></dl>
  <template v-if="entry.comparison">
   <h4>{{ entry.comparison.label }}</h4><p>{{ entry.comparison.outcome }}</p>
   <div class="exploration-contrast"><div v-for="condition in entry.comparison.conditions" :key="condition.id"><p>{{ condition.label }}</p><b>{{ condition.responseLabel }}</b></div></div>
   <small>Separate retrospective reports. Opportunities and other circumstances may differ; no causal contrast is estimated.</small>
  </template>
  <p v-else class="widget-meta">No condition comparison administered.</p>
  <template v-if="actions">
   <div v-if="entry.goal==='understand'&&entry.relatedQuestions.length" class="exploration-related"><p>Optional existing research questions related to this topic (not inferred mechanisms):</p><button v-for="q in entry.relatedQuestions" :key="q.id" class="secondary" @click="emit('model',q.id)">{{ q.title }}</button></div>
   <button class="text-button" @click="emit('delete',entry.id)">Delete exploration</button>
  </template>
 </article>
</template>
