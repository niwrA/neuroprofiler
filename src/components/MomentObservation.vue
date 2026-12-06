<script setup>
import {computed,ref,watch} from 'vue'
import {contexts} from '../data.js'
import {recordedResponseLabel} from '../domain/pilot-response.js'
import {downloadJson} from '../adapters/browser-export.js'
import MomentCapture from './MomentCapture.vue'
const props=defineProps({execute:{type:Function,required:true},revision:{type:Number,required:true},availableContexts:{type:Array,required:true},instrument:{type:Array,required:true},activities:{type:Array,required:true}})
const emit=defineEmits(['notice'])
const executeCapability=(id,input)=>{props.revision;return props.execute(id,input)}
const dynamicFields=computed(()=>props.instrument)
const dynamicActivities=computed(()=>props.activities)
const recordMoment=input=>executeCapability('observation.record-moment',input)
const dynamicFieldId=ref('energy')
const dynamicSecondId=ref('effort')
const dynamicContextFilter=ref('all')
const dynamicError=ref('')
const dynamicTimeline=computed(()=>executeCapability('observation.series',{fieldId:dynamicFieldId.value,contextId:dynamicContextFilter.value}))
const dynamicTransitions=computed(()=>executeCapability('observation.transitions',{fieldId:dynamicFieldId.value,contextId:dynamicContextFilter.value}))
const dynamicPairs=computed(()=>dynamicFieldId.value===dynamicSecondId.value?null:executeCapability('observation.coincidence',{first:dynamicFieldId.value,second:dynamicSecondId.value,contextId:dynamicContextFilter.value}))
const visibleDynamicMoments=computed(()=>executeCapability('observation.records',{contextId:dynamicContextFilter.value}))
const dynamicFieldLabel=id=>dynamicFields.value.find(field=>field.id===id)?.label||id
const dynamicResponseLabel=(fieldId,responseId)=>recordedResponseLabel(dynamicFields.value.find(field=>field.id===fieldId)?.options || [],responseId)
function deleteDynamicMoment(id){
  if(!confirm('Delete this momentary check-in from this browser?'))return
  dynamicError.value=''
  try{
    executeCapability('observation.delete-moment',{id,confirmed:true})
    emit('notice','Momentary check-in deleted')
  }catch(error){dynamicError.value=error.message}
}
function exportDynamicsInstrument(){
  downloadJson(executeCapability('export.definition',{definitionId:'moment'}),'neuroprofiler-momentary-pilot-v9-DRAFT.json')
}
function formatMomentTime(timestamp){
  return new Date(timestamp).toLocaleString()
}
watch(dynamicFieldId,fieldId=>{
  if(dynamicSecondId.value===fieldId)dynamicSecondId.value=dynamicFields.value.find(field=>field.id!==fieldId).id
})

</script>
<template>
<section class="interpretation-method research-workspace" aria-label="Individual dynamics pilot">
          <div>
            <span class="section-kicker">Individual dynamics · unvalidated pilot</span>
            <h2>How does your experience change over time?</h2>
            <p>Record your current state at different moments, rather than estimating a typical day. Nothing is collected automatically. These are separate momentary self-reports, not inferred brain states.</p>
            <p>Compare actual recorded moments and simultaneous responses. No missing observations are filled in, and no energy or recovery predictions are generated.</p>
          </div>
          <div>
            <MomentCapture :contexts="availableContexts" :instrument="instrument" :activities="activities" :record-moment="recordMoment" @saved="emit('notice','Momentary check-in saved locally')" />
            <p v-if="dynamicError" role="alert">{{ dynamicError }}</p>
            <h3>Observed timeline</h3>
            <label>Setting<select v-model="dynamicContextFilter"><option value="all">All settings</option><option v-for="context in contexts" :key="context.id" :value="context.id">{{ context.label }}</option></select></label>
            <label>Reported field<select v-model="dynamicFieldId"><option v-for="field in dynamicFields" :key="field.id" :value="field.id">{{ field.label }}</option></select></label>
            <p>{{ dynamicTimeline.length }} recorded moments in the selected setting. Times are displayed in your local timezone.</p>
            <p v-if="!dynamicTimeline.length">Save a check-in to start your timeline. There is no example data.</p>
            <ol v-else class="moment-timeline">
              <li v-for="point in dynamicTimeline.slice().reverse()" :key="point.id">
                <time :datetime="point.recordedAt">{{ formatMomentTime(point.recordedAt) }}</time>
                <span>{{ contexts.find(context=>context.id===point.contextId)?.label || point.contextId }} · {{ point.activity }}</span>
                <b>{{ point.label }}</b>
              </li>
            </ol>
            <div class="research-alternative">
              <h4>Observed transitions</h4>
              <p>Only adjacent records in the complete log, in the same setting, with substantive responses and a positive interval of at most {{ dynamicTransitions.maxGapHours }} hours.</p>
              <p>{{ dynamicTransitions.counts.higher }} higher · {{ dynamicTransitions.counts.same }} unchanged · {{ dynamicTransitions.counts.lower }} lower.</p>
              <p>Excluded pairs: {{ dynamicTransitions.excluded.missing }} missing response · {{ dynamicTransitions.excluded.longGap }} long gap · {{ dynamicTransitions.excluded.sameTimestamp }} same timestamp · {{ dynamicTransitions.excluded.ambiguousOrder }} next to a tied timestamp · {{ dynamicTransitions.excluded.differentContext }} different setting · {{ dynamicTransitions.excluded.outsideFilter }} outside filter.</p>
              <details v-if="dynamicTransitions.pairs.length"><summary>Recorded transitions ({{ dynamicTransitions.pairs.length }})</summary>
                <ul><li v-for="pair in dynamicTransitions.pairs" :key="pair.fromId+'-'+pair.toId">{{ formatMomentTime(pair.fromAt) }} → {{ formatMomentTime(pair.toAt) }} · {{ pair.elapsedMinutes }} minutes · {{ dynamicResponseLabel(dynamicFieldId,pair.fromResponseId) }} → {{ dynamicResponseLabel(dynamicFieldId,pair.toResponseId) }}</li></ul>
              </details>
              <p><small>{{ dynamicTransitions.interpretation }}</small></p>
            </div>
            <div class="research-alternative">
              <h4>Reports occurring together</h4>
              <label>Second field<select v-model="dynamicSecondId"><option v-for="field in dynamicFields.filter(field=>field.id!==dynamicFieldId)" :key="field.id" :value="field.id">{{ field.label }}</option></select></label>
              <template v-if="dynamicPairs">
                <p>{{ dynamicPairs.paired }} check-ins with both responses · {{ dynamicPairs.missing }} with at least one missing response.</p>
                <div v-if="dynamicPairs.paired" class="moment-table-scroll">
                  <table class="moment-table">
                    <caption>Same-check-in counts: {{ dynamicFieldLabel(dynamicFieldId) }} (rows), {{ dynamicFieldLabel(dynamicSecondId) }} (columns)</caption>
                    <thead><tr><th scope="col">Category</th><th v-for="n in 5" :key="n" scope="col">{{ dynamicResponseLabel(dynamicSecondId,'level_'+n) }}</th></tr></thead>
                    <tbody><tr v-for="(row,i) in dynamicPairs.cells" :key="i"><th scope="row">{{ dynamicResponseLabel(dynamicFieldId,'level_'+(i+1)) }}</th><td v-for="(count,j) in row" :key="j" :class="{'moment-count':count>0}">{{ count }}</td></tr></tbody>
                  </table>
                </div>
                <p><small>{{ dynamicPairs.interpretation }}</small></p>
              </template>
            </div>
            <details v-if="visibleDynamicMoments.length"><summary>Manage recorded moments ({{ visibleDynamicMoments.length }})</summary>
              <article v-for="moment in visibleDynamicMoments" :key="moment.id" class="research-alternative">
                <p><b>{{ formatMomentTime(moment.recordedAt) }}</b> · {{ contexts.find(context=>context.id===moment.contextId)?.label || moment.contextId }} · {{ moment.activity }}</p>
                <ul><li v-for="response in moment.responses" :key="response.fieldId">{{ dynamicFieldLabel(response.fieldId) }}: {{ dynamicResponseLabel(response.fieldId,response.responseId) }}</li></ul>
                <p v-if="moment.note">{{ moment.note }}</p>
                <button class="secondary" @click="deleteDynamicMoment(moment.id)">Delete moment</button>
              </article>
            </details>
            <button class="secondary" @click="exportDynamicsInstrument">Export momentary instrument (JSON, no personal data)</button>
          </div>
        </section>


</template>
