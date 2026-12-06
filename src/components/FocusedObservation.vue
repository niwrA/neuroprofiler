<script setup>
import {computed,ref,reactive,watch,onMounted,nextTick} from 'vue'
import {RESEARCH_QUESTIONS} from '../domain/hypotheses.js'
const props=defineProps({execute:{type:Function,required:true},revision:{type:Number,required:true},availableContexts:{type:Array,required:true},questionId:{type:String,required:true},initialContext:{type:String,default:'self'}})
const emit=defineEmits(['notice','update:questionId','export'])
const executeCapability=(id,input)=>{props.revision;return props.execute(id,input)}
const conditionFields = [
  { id: 'sensoryLoad', label: 'Sensory load' },
  { id: 'socialDemand', label: 'Social demand' },
  { id: 'timePressure', label: 'Time pressure' },
  { id: 'fatigue', label: 'Current fatigue' },
  { id: 'stress', label: 'Current stress' },
  { id: 'energy', label: 'Current energy' },
]
const emptyConditions = () => Object.fromEntries(conditionFields.map(field => [field.id, 'unknown']))

function splitConditions(draft) {
  return {
    context: { sensoryLoad: draft.sensoryLoad, socialDemand: draft.socialDemand, timePressure: draft.timePressure },
    state: { fatigue: draft.fatigue, stress: draft.stress, energy: draft.energy },
  }
}

const emptyResearchDraft=()=>({...emptyConditions(),contextId:props.availableContexts.some(c=>c.id===props.initialContext)?props.initialContext:'self',value:'',note:'',consent:false})
const researchDraft=reactive(emptyResearchDraft()),researchError=ref(''),researchLogHeading=ref(null)
const researchQuestions=RESEARCH_QUESTIONS
const researchQuestionId=computed({get:()=>props.questionId,set:id=>emit('update:questionId',id)})
const researchFactor=computed(()=>researchQuestions.find(q=>q.id===researchQuestionId.value)?.contextFactor||'timePressure')
const researchInspection=computed(()=>executeCapability('research.inspect',{questionId:researchQuestionId.value}))
const researchResults=computed(()=>executeCapability('research.summary',{questionId:researchQuestionId.value,factor:researchFactor.value}))
const recentResearchSessions=computed(()=>executeCapability('research.records',{questionId:researchQuestionId.value}))
watch(researchQuestionId,()=>{Object.assign(researchDraft,emptyResearchDraft());researchError.value=''})
onMounted(async()=>{await nextTick();researchLogHeading.value?.focus({preventScroll:true})})
function recordResearchCheckin() {
  researchError.value = ''
  try {
    executeCapability('research.record-focused',{
      questionId:researchQuestionId.value,contextId:researchDraft.contextId,value:researchDraft.value,
      ...splitConditions(researchDraft),note:researchDraft.note,consent:researchDraft.consent,
    })
    Object.assign(researchDraft, emptyResearchDraft())
    emit('notice','Research check-in saved locally')
  } catch (error) { researchError.value = error.message }
}
function deleteResearchCheckin(id) {
  if (!confirm('Delete this research check-in from this browser?')) return
  researchError.value = ''
  try {
    executeCapability('research.delete-focused',{id,confirmed:true})
    emit('notice','Research check-in deleted')
  } catch (error) { researchError.value = error.message }
}

const exportResearchRecords=()=>emit('export')
</script>
<template>
<section class="interpretation-method research-workspace" aria-label="Personal research log">
          <div><span class="section-kicker">Personal research · opt-in check-ins</span><h2 ref="researchLogHeading" tabindex="-1">Explore your own question</h2><p>Each new entry explicitly links one current rating to the conditions you report at the same time. Older assessments are not linked or rewritten. Entries remain in this browser.</p></div>
          <div>
            <label for="focused-checkin-question">Question</label>
            <select id="focused-checkin-question" v-model="researchQuestionId"><option v-for="question in researchQuestions" :key="question.id" :value="question.id">{{ question.title }}</option></select>
            <div class="research-fields">
              <label>Setting <select v-model="researchDraft.contextId"><option v-for="context in availableContexts" :key="context.id" :value="context.id">{{ context.label }}</option></select></label>
              <label>Current {{ researchInspection.constructId }} rating (0–100; higher means more of this tendency) <input v-model.number="researchDraft.value" type="number" min="0" max="100" step="1" placeholder="Enter rating" /></label>
              <label v-for="field in conditionFields" :key="field.id">{{ field.label }}<select v-model="researchDraft[field.id]"><option value="unknown">Not recorded</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
            </div>
            <label>Optional note (up to 1000 characters)<textarea v-model="researchDraft.note" maxlength="1000" rows="2"></textarea></label>
            <label class="research-consent"><input v-model="researchDraft.consent" type="checkbox" /><span>I choose to save this check-in in my local personal research log.</span></label>
            <button class="primary" :disabled="!researchDraft.consent || !Number.isInteger(researchDraft.value) || researchDraft.value < 0 || researchDraft.value > 100" @click="recordResearchCheckin">Save linked check-in</button>
            <p v-if="researchError" role="alert">{{ researchError }}</p>
            <p><b>{{ researchResults.count }} linked check-ins</b> for this question · {{ researchResults.distinctContexts }} setting(s).</p>
            <p>Exploratory view by {{ researchFactor }}: <span v-for="level in ['low','medium','high','unknown']" :key="level">{{ level }}: {{ researchResults.byLevel[level].count }} (mean {{ researchResults.byLevel[level].mean ?? '—' }}) · </span></p>
            <p v-if="researchResults.comparison"><b>Descriptive high–low difference:</b> {{ researchResults.comparison.difference }} points. Not an estimated causal effect, validated test or significance result.</p>
            <p v-else>At least two low and two high reports are required before showing a descriptive comparison. Missing data are not inferred.</p>
            <div v-if="recentResearchSessions.length"><b>Recent check-ins for this question</b>
              <div v-for="entry in recentResearchSessions" :key="entry.id" class="research-entry"><span>{{ entry.recordedAt.slice(0,16).replace('T',' ') }} · {{ entry.contextId }} · {{ entry.observation.value }}/100</span><button class="secondary" @click="deleteResearchCheckin(entry.id)">Delete</button></div>
            </div>
            <button class="secondary" @click="exportResearchRecords">Export private raw records (JSON)</button>
            <p><small>Raw export includes timestamps, responses, conditions and notes; the existing profile summary export does not.</small></p>
          </div>
        </section>

</template>
