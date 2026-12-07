<script setup>
import {computed,ref,watch} from 'vue'
import {contexts} from '../data.js'
import ExplanationGraph from './ExplanationGraph.vue'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:Number,relationId:{type:String,required:true},contextId:{type:String,required:true}})
const emit=defineEmits(['observe','plans'])
const selectedId=ref('forward')
watch(()=>props.relationId,()=>{selectedId.value='forward'})
const model=computed(()=>{props.revision;return props.execute('model.explanations',{relationId:props.relationId,contextId:props.contextId})})
const selected=computed(()=>model.value.alternatives.find(a=>a.id===selectedId.value))
const fieldName=id=>model.value.alternatives.flatMap(a=>a.graph.nodes).find(n=>n.id===id)?.label
const setting=id=>contexts.find(c=>c.id===id)?.label||id
function exportDefinition(){downloadJson(props.execute('export.definition',{definitionId:'explanations'}),'neuroprofiler-competing-explanations-v1-DRAFT.json')}
</script>
<template>
 <section class="research-alternative competing-explanations" aria-labelledby="explanation-heading">
  <p class="eyebrow">Explanatory model · conceptual</p><h2 id="explanation-heading">Competing explanations</h2>
  <p>Different processes could produce the same experience. Explore each possibility separately. These candidates may coexist; none is identified as the cause of your experience.</p>
  <div class="explanation-selector" role="group" aria-label="Select candidate explanation">
   <button v-for="a in model.alternatives" :key="a.id" class="explanation-option" :aria-pressed="selectedId===a.id" @click="selectedId=a.id"><b>{{ a.label }}</b><small>Untested<template v-if="a.observations"> · {{ a.observations.usablePairs }} usable pairs</template></small></button>
  </div>
  <article class="explanation-detail">
   <h3>{{ selected.label }}</h3><p>{{ selected.statement }}</p>
   <ExplanationGraph :graph="selected.graph" />
   <h4>What could help distinguish this?</h4><p>{{ selected.investigation }}</p>
   <template v-if="selected.observations">
    <h4>Available observations</h4>
    <p>{{ selected.observations.usablePairs }} usable pairs · {{ selected.observations.displayableStrata }} groups meeting the descriptive display rule.</p>
    <p v-if="selected.id==='context'">{{ model.coverage.missingModerator }} otherwise usable forward pairs excluded because the additional starting field was missing.</p>
    <p v-if="!selected.observations.usablePairs">No usable pairs for this comparison. Nothing can be concluded from their absence.</p>
    <p v-else-if="!selected.observations.displayableStrata">Available reports do not yet meet the existing minimum display rule. This is a coverage limitation, not evidence against the explanation.</p>
    <details v-if="selected.observations.comparisons.length"><summary>Inspect descriptive direction counts ({{ selected.observations.comparisons.length }} groups)</summary>
     <article v-for="group in selected.observations.comparisons" :key="group.id" class="explanation-counts">
      <h5>{{ setting(group.contextId) }} · {{ group.initialActivity }}</h5>
      <p>Starting outcome: {{ group.baselineLabel }} · {{ group.intervalBand }}<template v-if="group.moderatorField"> · additional starting field: {{ fieldName('z0') }} — {{ group.moderatorLabel }}</template></p>
      <div class="explanation-table-scroll" tabindex="0" role="region" aria-label="Observed direction counts"><table class="explanation-table"><caption>Later outcome direction</caption><thead><tr><th scope="col">Starting exposure</th><th scope="col">Lower</th><th scope="col">Same</th><th scope="col">Higher</th><th scope="col">Total</th></tr></thead><tbody><tr v-for="id in ['low','high']" :key="id"><th scope="row">{{ id }}</th><td>{{ group[id].lower }}</td><td>{{ group[id].same }}</td><td>{{ group[id].higher }}</td><td>{{ group[id].total }}</td></tr></tbody></table></div>
      <p v-if="group.displayable">Direction of interest ({{ selected.observations.expectedDirection }}): {{ group.comparison.lowExpectedCount }}/{{ group.comparison.lowTotal }} low-exposure pairs; {{ group.comparison.highExpectedCount }}/{{ group.comparison.highTotal }} high-exposure pairs. Descriptive only.</p>
      <small v-else>Insufficient low/high coverage for displaying the contrast.</small>
     </article>
    </details>
   </template>
   <p v-else>No separate null test has been fitted. Inspect the other descriptive comparisons without interpreting a lack of contrast as equivalence.</p>
  </article>
  <details class="explanation-boundary"><summary>Compare coverage, not strength of explanations</summary><dl class="overview-responses"><div><dt>Forward usable pairs</dt><dd>{{ model.coverage.forward }}</dd></div><div><dt>Reverse usable pairs</dt><dd>{{ model.coverage.reverse }}</dd></div><div><dt>Pairs usable in both directions</dt><dd>{{ model.coverage.shared }}</dd></div><div><dt>Forward pairs with additional field recorded</dt><dd>{{ model.coverage.conditioned }}</dd></div></dl><p>Different eligibility and starting categories mean these comparisons do not represent competing effect sizes.</p></details>
  <details class="explanation-boundary"><summary>Important conditions not yet measured</summary><ul><li v-for="condition in model.definition.unmeasured" :key="condition">{{ condition }}</li></ul></details>
  <details class="explanation-boundary"><summary>How to investigate further, if you want to</summary><article v-for="step in model.nextSteps" :key="step.id"><h4>{{ step.label }}</h4><p>{{ step.description }}</p></article><div class="dashboard-top-actions"><button class="secondary" @click="emit('observe')">Open momentary check-ins</button><button class="secondary" @click="emit('plans',{relationId,contextId})">Set up a plan for the forward relationship</button></div></details>
  <details class="explanation-boundary"><summary>Interpretive limits and model definition</summary><ul><li v-for="limit in model.limitations" :key="limit">{{ limit }}</li></ul><button class="secondary" @click="exportDefinition">Export competing explanations (definition only)</button></details>
 </section>
</template>
