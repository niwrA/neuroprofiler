<script setup>
import { computed,onMounted,ref } from 'vue'
import PersonalModelLearning from './PersonalModelLearning.vue'
import ExplorationReport from './ExplorationReport.vue'
import CompetingExplanations from './CompetingExplanations.vue'
import { contexts } from '../data.js'
import { CANDIDATE_RELATIONS,MODEL_LAYERS,PAIR_POLICY } from '../domain/functional-model.js'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:{type:Number,required:true},initialRelation:{type:String,default:''},initialContext:{type:String,default:'all'}})
const pageHeading=ref(null)
onMounted(()=>pageHeading.value?.focus({preventScroll:true}))
const emit=defineEmits(['back','explore','observe','plans'])
const relationId=ref(CANDIDATE_RELATIONS.some(r=>r.id===props.initialRelation)?props.initialRelation:CANDIDATE_RELATIONS[0].id)
const contextId=ref(contexts.some(c=>c.id===props.initialContext)?props.initialContext:'all')
const exploration=computed(()=>{props.revision;return props.execute('exploration.evidence',{relationId:relationId.value,contextId:contextId.value})})
const inquiry=computed(()=>{props.revision;return props.execute('inquiry.evidence',{relationId:relationId.value,contextId:contextId.value})})
const evaluation=computed(()=>{props.revision;return props.execute('model.evaluate',{relationId:relationId.value,contextId:contextId.value})})
const settingLabel=id=>contexts.find(c=>c.id===id)?.label||id
const timestamp=value=>new Date(value).toLocaleString()
function exportDefinition(){downloadJson(props.execute('export.definition',{definitionId:'functional'}),'neuroprofiler-functional-model-v10-DRAFT.json')}
</script>
<template>
  <section class="functional-model-page">
    <button class="back-link" @click="emit('back')">← Understand</button>
    <div class="page-intro"><p class="eyebrow">Individual functional model · exploratory</p><h1 ref="pageHeading" tabindex="-1">Understand your <em>changing experience.</em></h1><p>This model brings together different kinds of information without assigning you a type or deciding what you should change.</p></div>
    <details class="research-alternative"><summary>Model structure and evidence layers</summary><div class="functional-grid">
      <article v-for="layer in MODEL_LAYERS" :key="layer.id" class="research-alternative">
        <h3>{{ layer.label }}</h3><p>{{ layer.role }}</p><small>Source: {{ layer.source }}</small>
      </article>
    </div></details>
    <details class="research-alternative">
      <summary>Conceptual state model — not fitted</summary>
      <p class="functional-equation">x(t+Δ) = Fθ(x(t), c(t), a(t), h(t)) + ε</p>
      <p>Possible relationships between state, conditions, activity and history. Actual self-reports are observations, not the latent state itself. No individual parameters or noise distributions have been estimated.</p>
    </details>
    <section class="research-alternative functional-controls">
      <h2>Candidate relationships</h2>
      <label for="functional-relation">Research question</label>
      <select id="functional-relation" v-model="relationId"><option v-for="r in CANDIDATE_RELATIONS" :key="r.id" :value="r.id">{{ r.title }}</option></select>
      <label for="functional-context">Setting</label>
      <select id="functional-context" v-model="contextId"><option value="all">All settings (stratified)</option><option v-for="c in contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select>
      <p><b>Candidate prediction — untested:</b> {{ evaluation.relation.prediction }}</p>
      <p><b>Possible mechanism families:</b> {{ evaluation.relation.mechanisms.join(', ') }}. These are not inferred from your responses.</p>
      <h3>Other explanations to consider</h3>
      <ul><li v-for="alternative in evaluation.relation.alternatives" :key="alternative">{{ alternative }}</li></ul>
    </section>
    <CompetingExplanations :execute="execute" :revision="revision" :relation-id="relationId" :context-id="contextId" @observe="emit('observe')" @plans="emit('plans',$event)" />
    <section class="research-alternative">
      <h2>Relevant functional self-reports</h2>
      <p>These are retrospective reports selected for topic relevance, not evidence that the candidate mechanism or relationship is present. The newest inquiry in each setting is shown separately.</p>
      <p v-if="!inquiry.groups.length">No completed functional inquiry for this setting yet.</p>
      <details v-for="group in inquiry.groups" :key="group.id"><summary>{{ settingLabel(group.contextId) }} · {{ timestamp(group.recordedAt) }}</summary><ul><li v-for="item in group.items" :key="item.itemId">{{ item.text }} <b>{{ item.label }}</b> <small>({{ item.facet.replaceAll('_',' ') }})</small></li></ul></details>
    </section>
    <section class="research-alternative">
      <h2>Personal evaluation and reported condition contrasts</h2>
      <p>These are the person's own evaluations and retrospective comparisons. They are selected by topic relevance, not treated as matched observations or proof of a relationship.</p>
      <p v-if="!exploration.records.length">No relevant personal exploration recorded yet.</p>
      <ExplorationReport v-for="entry in exploration.records" :key="entry.id" :entry="entry" :setting-label="settingLabel(entry.contextId)" />
      <button class="secondary" @click="emit('explore')">Explore a topic</button>
    </section>
    <section class="research-alternative">
      <h2>What is observable in your log?</h2>
      <p>{{ evaluation.quality.validUniqueRecords }} valid unique moments; {{ evaluation.episodeCount }} eligible time pairs before relation-specific filters; {{ evaluation.usableEpisodes }} pairs with usable answers for this question.</p>
      <p v-if="!evaluation.usableEpisodes">There are no usable pairs for this question yet. No example observations or inferred values have been added.</p>
      <p v-else-if="!evaluation.displayableStrata">The recorded categories do not yet provide enough comparable coverage for a low-versus-high descriptive contrast. This is not evidence for or against the hypothesis.</p>
      <p v-else>{{ evaluation.displayableStrata }} groups have enough observations for a descriptive contrast. The hypothesis remains untested.</p>
      <details><summary>How pairs are selected and excluded</summary>
        <p>Non-overlapping adjacent moments in the complete validated log, same setting, {{ PAIR_POLICY.minimumMinutes }}–{{ PAIR_POLICY.maximumMinutes }} minutes apart. Filtering happens after pairing. Starting activity is a snapshot, not an exposure over the entire interval.</p>
        <p>{{ evaluation.quality.invalidRecords }} invalid records; {{ evaluation.quality.duplicateIds }} duplicate-ID records; {{ evaluation.quality.conflictingIds }} conflicting IDs; {{ evaluation.quality.ambiguousTimestamps }} ambiguous timestamps.</p>
        <ul><li v-for="(count,reason) in evaluation.episodeExcluded" :key="reason">{{ reason }}: {{ count }}</li></ul>
        <p>Additional relation-specific exclusions:</p>
        <ul><li v-for="(count,reason) in evaluation.excluded" :key="reason">{{ reason }}: {{ count }}</li></ul>
      </details>
      <article v-for="group in evaluation.comparisons" :key="group.id" class="research-alternative">
        <h3>{{ settingLabel(group.contextId) }} · {{ group.initialActivity }}</h3>
        <p>Starting outcome: {{ group.baselineLabel }} · interval: {{ group.intervalBand }}</p>
        <div class="functional-table-scroll" tabindex="0" role="region" aria-label="Outcome direction counts"><table class="functional-table"><caption>Observed subsequent outcome direction</caption><thead><tr><th scope="col">Starting exposure</th><th scope="col">Lower</th><th scope="col">Same</th><th scope="col">Higher</th><th scope="col">Total</th></tr></thead><tbody><tr><th scope="row">Low</th><td>{{ group.low.lower }}</td><td>{{ group.low.same }}</td><td>{{ group.low.higher }}</td><td>{{ group.low.total }}</td></tr><tr><th scope="row">High</th><td>{{ group.high.lower }}</td><td>{{ group.high.same }}</td><td>{{ group.high.higher }}</td><td>{{ group.high.total }}</td></tr></tbody></table></div>
        <p v-if="group.displayable">Predicted direction ({{ evaluation.relation.expected }}): {{ group.comparison.lowExpectedCount }}/{{ group.comparison.lowTotal }} low-exposure pairs; {{ group.comparison.highExpectedCount }}/{{ group.comparison.highTotal }} high-exposure pairs. Descriptive only.</p>
        <p v-else><small>At least {{ PAIR_POLICY.minimumPerExposureForDisplay }} pairs in each group are needed to display the contrast. This is a pilot display rule, not statistical adequacy.</small></p>
      </article>
      <details v-if="evaluation.observations.length"><summary>Inspect eligible source pairs ({{ evaluation.observations.length }})</summary>
        <article v-for="pair in evaluation.observations" :key="pair.startId+'-'+pair.endId" class="research-alternative">
          <p>{{ timestamp(pair.startAt) }} → {{ timestamp(pair.endAt) }} · {{ pair.elapsedMinutes }} minutes · {{ settingLabel(pair.contextId) }}</p>
          <p>Activity: {{ pair.initialActivity }} → {{ pair.endActivity }}; starting exposure: {{ pair.exposureLabel }}; outcome: {{ pair.beforeLabel }} → {{ pair.afterLabel }}.</p>
          <details><summary>Source check-in identifiers</summary><p class="functional-id">{{ pair.startId }} → {{ pair.endId }}</p></details>
        </article>
      </details>
    </section>
    <PersonalModelLearning :execute="props.execute" :revision="props.revision" :relation-id="relationId" :context-id="contextId" />
    <section class="research-alternative"><h2>Interpretive boundaries</h2><ul><li v-for="limitation in evaluation.limitations" :key="limitation">{{ limitation }}</li></ul><p>Whether any of this is useful, desirable or problematic is your own evaluation. No intervention is automatically recommended.</p><button class="secondary" @click="exportDefinition">Export model definition (no personal data)</button></section>
  </section>
</template>
<style scoped>
.functional-model-page{max-width:1000px;margin:0 auto}
.functional-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:.75rem}
.functional-grid .research-alternative{margin:0}
.functional-controls select{display:block;width:100%;margin:.3rem 0 1rem;padding:.65rem;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.5rem;font:inherit}
.functional-controls select option{color:CanvasText;background:Canvas}
.functional-equation,.functional-id{overflow-wrap:anywhere}
.functional-table-scroll{max-width:100%;overflow-x:auto}
.functional-table{width:100%;border-collapse:collapse;font-size:.85em}
.functional-table caption{text-align:left;margin-bottom:.5rem}
.functional-table th,.functional-table td{border:1px solid currentColor;padding:.35rem;text-align:center}
</style>
