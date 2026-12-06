<script setup>
import {computed,ref,reactive,watch} from 'vue'
import {contexts} from '../data.js'
import {recordedResponseLabel} from '../domain/pilot-response.js'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:{type:Number,required:true},availableContexts:{type:Array,required:true}})
const emit=defineEmits(['notice'])
const executeCapability=(id,input)=>{props.revision;return props.execute(id,input)}
const definition=executeCapability('export.definition',{definitionId:'facet'})
const facetTopics=definition.topics
const facetConditionFields=definition.conditionFields
const facetTopicId = ref('focus')
const facetFilterContext = ref('all')
const facetTopic = computed(() => facetTopics.find(topic => topic.id === facetTopicId.value))
const facetToday = () => new Date().toISOString().slice(0,10)
const emptyFacetDraft = () => ({
  contextId:'self', occasionDate:facetToday(), answers:{},
  conditions:Object.fromEntries(facetConditionFields.map(field=>[field.id,'unknown'])),
  note:'', consent:false,
})
const facetDraft = reactive(emptyFacetDraft())
const facetError = ref('')
const facetSummary = computed(() => executeCapability('experience.summary',{topicId:facetTopicId.value,contextId:facetFilterContext.value}))
const visibleFacetSessions = computed(() => executeCapability('experience.records',{topicId:facetTopicId.value,contextId:facetFilterContext.value}))
function resetFacetDraft() {
  Object.assign(facetDraft,emptyFacetDraft())
  facetError.value=''
}

function recordFacetCheckin() {
  facetError.value=''
  try {
    executeCapability('experience.record',{topicId:facetTopicId.value,...facetDraft,answers:Object.fromEntries(Object.entries(facetDraft.answers).filter(([,value])=>value!==undefined))})
    resetFacetDraft()
    emit('notice','Multidimensional check-in saved locally')
  } catch(error) { facetError.value=error.message }
}
function deleteFacetCheckin(id) {
  if(!confirm('Delete this multidimensional check-in from this browser?'))return
  facetError.value=''
  try {
    executeCapability('experience.delete',{id,confirmed:true})
    emit('notice','Multidimensional check-in deleted')
  } catch(error) { facetError.value=error.message }
}
function exportFacetInstrument() {
  downloadJson(executeCapability('export.definition',{definitionId:'facet'}),'neuroprofiler-multidimensional-pilot-v8-DRAFT.json')
}
watch(facetTopicId,resetFacetDraft)

</script>
<template>
<section class="interpretation-method research-workspace" aria-label="Multidimensional measurement pilot">
          <div>
            <span class="section-kicker">Multidimensional measurement · unvalidated pilot</span>
            <h2>Ability, preference and cost are different.</h2>
            <p>You may enjoy an activity, feel capable of doing it and still need recovery afterwards. Report each aspect separately, for one recent occasion. These new records do not change your original map.</p>
            <p>Only perceived capacity and reported behavior are collected here, not objective performance. Conditions are descriptors, and an energy change is not evidence that the activity caused it.</p>
          </div>
          <div>
            <label for="facet-topic">Pilot topic</label>
            <select id="facet-topic" v-model="facetTopicId">
              <option v-for="topic in facetTopics" :key="topic.id" :value="topic.id">{{ topic.label }}</option>
            </select>
            <form @submit.prevent="recordFacetCheckin" class="research-alternative">
              <p><b>{{ facetTopic.activity }}</b> Use the same occasion for every question, within the last seven UTC calendar days, including today.</p>
              <label>Occasion date <input v-model="facetDraft.occasionDate" type="date" :max="facetToday()" required /></label>
              <label>Setting
                <select v-model="facetDraft.contextId">
                  <option v-for="context in availableContexts" :key="context.id" :value="context.id">{{ context.label }}</option>
                </select>
              </label>
              <fieldset v-for="item in facetTopic.items" :key="item.id" class="facet-item">
                <legend>{{ item.label }}</legend>
                <label :for="'facet-'+item.id">{{ item.question }}</label>
                <select :id="'facet-'+item.id" v-model="facetDraft.answers[item.facetId]">
                  <option :value="undefined">Not answered (optional)</option>
                  <option v-for="option in item.options" :key="option.id" :value="option.id">{{ option.label }}</option>
                </select>
              </fieldset>
              <fieldset class="facet-item">
                <legend>Conditions during that occasion</legend>
                <label v-for="field in facetConditionFields" :key="field.id">{{ field.label }}
                  <select v-model="facetDraft.conditions[field.id]">
                    <option v-for="option in field.options" :key="option" :value="option">{{ option }}</option>
                  </select>
                </label>
              </fieldset>
              <label>Optional personal note<textarea v-model="facetDraft.note" maxlength="1000" rows="2"></textarea></label>
              <label class="research-consent"><input type="checkbox" v-model="facetDraft.consent" /> I consent to saving this entry on this device.</label>
              <button type="submit" class="primary" :disabled="!facetDraft.consent">Save separate responses</button>
              <p v-if="facetError" role="alert">{{ facetError }}</p>
            </form>
            <h3>Reported experiences</h3>
            <label for="facet-context-filter">Filter by setting</label>
            <select id="facet-context-filter" v-model="facetFilterContext">
              <option value="all">All settings (combined)</option>
              <option v-for="context in contexts" :key="context.id" :value="context.id">{{ context.label }}</option>
            </select>
            <p>{{ facetSummary.sessionCount }} saved entries across {{ facetSummary.distinctOccasionDates }} distinct dates. Same-day entries may refer to the same event.</p>
            <div v-if="facetSummary.sessionCount">
              <article v-for="facet in facetSummary.facets" :key="facet.facetId" class="research-alternative">
                <h4>{{ facet.label }}</h4>
                <p>Most recent response: {{ facet.latest || 'No response' }} · {{ facet.answered }} substantive, {{ facet.missing }} missing.</p>
                <details><summary>Response distribution</summary><ul><li v-for="category in facet.counts" :key="category.id">{{ category.label }}: {{ category.count }}</li></ul></details>
              </article>
              <details><summary>Saved entries ({{ visibleFacetSessions.length }})</summary>
                <article v-for="entry in visibleFacetSessions" :key="entry.id" class="research-alternative">
                  <p><b>{{ entry.occasionDate }}</b> · {{ contexts.find(context=>context.id===entry.contextId)?.label || entry.contextId }}</p>
                  <ul><li v-for="response in entry.responses" :key="response.itemId">{{ facetTopic.items.find(item=>item.id===response.itemId)?.label }}: {{ recordedResponseLabel(facetTopic.items.find(item=>item.id===response.itemId)?.options || [], response.responseId) }}</li></ul>
                  <details><summary>Recorded conditions</summary><ul><li v-for="field in facetConditionFields" :key="field.id">{{ field.label }}: {{ entry.conditions[field.id] || 'unknown' }}</li></ul><p v-if="entry.note">{{ entry.note }}</p></details>
                  <button class="secondary" @click="deleteFacetCheckin(entry.id)">Delete entry</button>
                </article>
              </details>
            </div>
            <p><small>{{ facetSummary.interpretation }}</small></p>
            <button class="secondary" @click="exportFacetInstrument">Export pilot instrument (JSON, no personal data)</button>
          </div>
        </section>


</template>
