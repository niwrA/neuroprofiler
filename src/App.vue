<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { RESEARCH_QUESTIONS } from './domain/hypotheses.js' // EXPLANATORY_MODEL_V3
import { evidenceOverview, CONSTRUCT_REGISTRY } from './domain/validation.js' // SCIENTIFIC_VALIDATION_V5
import { ITEM_DICTIONARY, STUDY_PROTOCOLS, verifyItemDictionary } from './domain/research-protocol.js' // RESEARCH_PROTOCOL_V6
import { ITEM_REVIEWS, REVIEW_METHOD, compareInstrumentSource, reviewSummary } from './domain/item-review.js' // ITEM_CONTENT_REVIEW_V7
import { recordedResponseLabel } from './domain/pilot-response.js'
import { FACET_TOPICS, CONDITION_FIELDS } from './domain/facet-measurement.js' // MULTIDIMENSIONAL_V8
import { DYNAMIC_FIELDS, ACTIVITY_OPTIONS } from './domain/individual-dynamics.js' // INDIVIDUAL_DYNAMICS_V9
import FunctionalModel from './components/FunctionalModel.vue' // INDIVIDUAL_FUNCTIONAL_MODEL_V10
import ObservationDesign from './components/ObservationDesign.vue'
import PersonalDashboard from './components/PersonalDashboard.vue'
import { createWorkspaceCapabilities, readDashboard } from './application/workspace-capabilities.js'
import { defaultDashboardPreferences } from './experience/dashboard-composition.js'
import { contextIntakeFields, contextQuestionStats, contexts, defaults, groups, questions, stats } from './data'
import { validateAssessmentAnswer } from './application/assessment-instruments.js'
import QuestionInteraction from './components/QuestionInteraction.vue'
import {createLocalProfileRepository} from './adapters/local-profile-repository.js'
import {downloadJson,describeSelectedFile} from './adapters/browser-export.js'
import {DEFAULT_CONTEXT_INTAKE,availableContextsFor,initializeProfiles,hydrateProfileView} from './application/profile-lifecycle.js'
import {legacyReadModel,legacyGroupScore,differenceMeaning} from './domain/legacy-profile-projection.js'

const screen = ref('home')
const mobileMenu = ref(false)
const profileMenu = ref(false)
const createProfileOpen = ref(false)
const manageProfileOpen = ref(false)
const newProfileName = ref('')
const editProfileName = ref('')
const profiles = ref([])
const activeProfileId = ref('')
const compareProfileIds = ref([])
const startupError=ref('')
const profileError=ref('')
const workspaceRevision=ref(0)
let profileRepository=null
const assessmentIndex = ref(0)
const assessmentAnswers = reactive({})
const generalAssessmentDraft=ref({})
const contextAssessmentDraft=ref({})
const assessmentError=ref('')
const contextIntake=reactive({...DEFAULT_CONTEXT_INTAKE})
const contextIntakeDraft=reactive({...DEFAULT_CONTEXT_INTAKE})
const contextAnswers = reactive({})
const observations = ref([])
const contextSessions = ref([])
const researchSessions = ref([])
const facetSessions = ref([])
const dynamicMoments=ref([])
const observationPlans=ref([])
const dashboardPreferences=ref(defaultDashboardPreferences())
const dashboardError=ref('')
const dashboardRefresh=ref(0)
function currentAssessmentProfile(){
 return {id:activeProfile.value?.id,name:activeProfile.value?.name,contextIntake:{...contextIntake},scores:{...scores},observations:observations.value,contextAnswers:{...contextAnswers},contextScores:{...contextScores},contextSessions:contextSessions.value,contextWeights:{...contextWeights},contextSetupCompleted:contextSetupCompleted.value}
}
const executeCapability=(id,input={})=>workspaceCapabilities.execute(id,input)
const workspaceCapabilities=createWorkspaceCapabilities({
  readActive:()=>({
    profileId:activeProfile.value?.id,
    availableContexts:availableContextsFor(contextIntake),
    moments:dynamicMoments.value,
    experiences:facetSessions.value,
    focused:researchSessions.value,
    plans:observationPlans.value,
    assessmentProfile:activeProfile.value?currentAssessmentProfile():null,
    rawProfile:activeProfile.value,
  }),
  persistMoments:(profileId,next)=>persistProfilePatch(profileId,{dynamicMoments:next}),
  commitProfilePatch:persistProfilePatch,
  readCollection:()=>({profiles:profiles.value,activeProfileId:activeProfileId.value,compareProfileIds:compareProfileIds.value}),
  commitCollection:commitProfileCollection,
  newProfileId:makeId,
})
const dashboardInstrument=workspaceCapabilities.momentInstrument()
const dashboardData=computed(()=>{
  dashboardRefresh.value
  return activeProfile.value?readDashboard(workspaceCapabilities):null
})
function recordDashboardMoment(input){
  const result=workspaceCapabilities.execute('observation.record-moment',input)
  savedNotice.value='Momentary check-in saved locally'
  return result
}
function saveDashboardPreferences(value){
  dashboardError.value=''
  try{
    const profile=activeProfile.value
    if(!profile)throw Error('Select a local profile first')
    executeCapability('profile.save-presentation',{preferences:value,consent:true})
  }catch(error){dashboardError.value=error.message}
}
function dashboardAction(action){
  switch(action){
    case 'observe.moment':openObservation('moment');break
    case 'observe.facet':openObservation('facet');break
    case 'observe.linked':openObservation('linked');break
    case 'understand.model':go('functional-model');break
    case 'understand.patterns':go('patterns');break
    case 'research.plans':openResearch('plans');break
    case 'research.evidence':openResearch('evidence');break
    case 'profile.map':go('map');break
    case 'profile.contexts':go('worlds');break
    case 'profile.assess':startJourney();break
    case 'method':go('method');break
  }
}
const planError=ref('')
const observeMode=ref('moment')
const researchMode=ref('plans')
// Single adapter for migrated commands. Commit storage before publishing reactive state.
function persistProfilePatch(profileId,patch){
  const profile=activeProfile.value
  if(!profile||profile.id!==profileId)throw Error('Active profile changed')
  const refTargets={dynamicMoments,facetSessions,researchSessions,observationPlans,observations,contextSessions,dashboardPreferences,contextSetupCompleted}
  const objectTargets={answers:assessmentAnswers,scores,contextAnswers,contextScores,contextWeights,contextIntake}
  const keys=Object.keys(patch)
  if(keys.some(key=>!Object.hasOwn(refTargets,key)&&!Object.hasOwn(objectTargets,key)&&key!=='completed'))throw Error('Unsupported profile patch')
  for(const key of ['dynamicMoments','facetSessions','researchSessions','observationPlans']){
    if(keys.includes(key)&&Array.isArray(profile[key])&&profile[key].length!==refTargets[key].value.length)throw Error('This collection contains excluded or duplicate records. Export the raw records before resolving the storage issue; no records were overwritten.')
  }
  const clean=JSON.parse(JSON.stringify(patch)),updatedAt=new Date().toISOString()
  const next=profiles.value.map(item=>item.id===profileId?{...item,...clean,updatedAt}:item)
  profileRepository.write({profiles:next,activeProfileId:profileId,compareProfileIds:compareProfileIds.value})
  profiles.value=next
  for(const key of keys){
    if(Object.hasOwn(refTargets,key))refTargets[key].value=clean[key]
    else if(Object.hasOwn(objectTargets,key))replaceObject(objectTargets[key],clean[key])
  }
  workspaceRevision.value++
}
function replaceObject(target,value){for(const key of Object.keys(target))delete target[key];Object.assign(target,value||{})}

function saveObservationPlan(input){
  planError.value=''
  try{
    workspaceCapabilities.execute('research.create-plan',input)
    savedNotice.value='Observation plan saved locally'
  }catch(error){planError.value=error.message}
}
function endObservationPlan(id){
  if(!confirm('Stop this observation plan?'))return
  planError.value=''
  try{
    workspaceCapabilities.execute('research.stop-plan',{id,confirmed:true})
    savedNotice.value='Observation plan stopped'
  }catch(error){planError.value=error.message}
}
function deleteObservationPlan(id){
  if(!confirm('Delete this observation plan? Your existing check-ins will stay in the local log.'))return
  planError.value=''
  try{workspaceCapabilities.execute('research.delete-plan',{id,confirmed:true})}
  catch(error){planError.value=error.message}
}
function openObservation(mode='moment'){
  observeMode.value=mode
  go('observe')
}
function openResearch(mode='plans'){
  researchMode.value=mode
  go('research')
}
const dynamicFields=DYNAMIC_FIELDS
const dynamicActivities=ACTIVITY_OPTIONS
const dynamicFieldId=ref('energy')
const dynamicSecondId=ref('effort')
const dynamicContextFilter=ref('all')
const emptyDynamicDraft=()=>({contextId:'self',activity:'unknown',answers:{},note:'',consent:false})
const dynamicDraft=reactive(emptyDynamicDraft())
const dynamicError=ref('')
const dynamicTimeline=computed(()=>executeCapability('observation.series',{fieldId:dynamicFieldId.value,contextId:dynamicContextFilter.value}))
const dynamicTransitions=computed(()=>executeCapability('observation.transitions',{fieldId:dynamicFieldId.value,contextId:dynamicContextFilter.value}))
const dynamicPairs=computed(()=>dynamicFieldId.value===dynamicSecondId.value?null:executeCapability('observation.coincidence',{first:dynamicFieldId.value,second:dynamicSecondId.value,contextId:dynamicContextFilter.value}))
const visibleDynamicMoments=computed(()=>dynamicMoments.value.filter(m=>dynamicContextFilter.value==='all'||m.contextId===dynamicContextFilter.value).slice().sort((a,b)=>b.recordedAt.localeCompare(a.recordedAt)))
const dynamicFieldLabel=id=>dynamicFields.find(field=>field.id===id)?.label||id
const dynamicResponseLabel=(fieldId,responseId)=>recordedResponseLabel(dynamicFields.find(field=>field.id===fieldId)?.options || [],responseId)
function resetDynamicDraft(){
  Object.assign(dynamicDraft,emptyDynamicDraft())
  dynamicError.value=''
}

function recordDynamicMoment(){
  dynamicError.value=''
  try{
    workspaceCapabilities.execute('observation.record-moment',{...dynamicDraft})
    resetDynamicDraft()
    savedNotice.value='Momentary check-in saved locally'
  }catch(error){dynamicError.value=error.message}
}
function deleteDynamicMoment(id){
  if(!confirm('Delete this momentary check-in from this browser?'))return
  dynamicError.value=''
  try{
    workspaceCapabilities.execute('observation.delete-moment',{id,confirmed:true})
    savedNotice.value='Momentary check-in deleted'
  }catch(error){dynamicError.value=error.message}
}
function exportDynamicsInstrument(){
  downloadResearchJson(executeCapability('export.definition',{definitionId:'moment'}),'neuroprofiler-momentary-pilot-v9-DRAFT.json')
}
function formatMomentTime(timestamp){
  return new Date(timestamp).toLocaleString()
}
watch(dynamicFieldId,fieldId=>{
  if(dynamicSecondId.value===fieldId)dynamicSecondId.value=dynamicFields.find(field=>field.id!==fieldId).id
})
const facetTopics = FACET_TOPICS
const facetConditionFields = CONDITION_FIELDS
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
const visibleFacetSessions = computed(() => facetSessions.value.filter(session=>session.topicId===facetTopicId.value&&(facetFilterContext.value==='all'||session.contextId===facetFilterContext.value)).slice().sort((a,b)=>b.occasionDate.localeCompare(a.occasionDate)||Date.parse(b.recordedAt)-Date.parse(a.recordedAt)))
function resetFacetDraft() {
  Object.assign(facetDraft,emptyFacetDraft())
  facetError.value=''
}

function recordFacetCheckin() {
  facetError.value=''
  try {
    workspaceCapabilities.execute('experience.record',{topicId:facetTopicId.value,...facetDraft,answers:Object.fromEntries(Object.entries(facetDraft.answers).filter(([,value])=>value!==undefined))})
    resetFacetDraft()
    savedNotice.value='Multidimensional check-in saved locally'
  } catch(error) { facetError.value=error.message }
}
function deleteFacetCheckin(id) {
  if(!confirm('Delete this multidimensional check-in from this browser?'))return
  facetError.value=''
  try {
    workspaceCapabilities.execute('experience.delete',{id,confirmed:true})
    savedNotice.value='Multidimensional check-in deleted'
  } catch(error) { facetError.value=error.message }
}
function exportFacetInstrument() {
  downloadResearchJson(executeCapability('export.definition',{definitionId:'facet'}),'neuroprofiler-multidimensional-pilot-v8-DRAFT.json')
}
watch(facetTopicId,resetFacetDraft)
const conditionFields = [
  { id: 'sensoryLoad', label: 'Sensory load' },
  { id: 'socialDemand', label: 'Social demand' },
  { id: 'timePressure', label: 'Time pressure' },
  { id: 'fatigue', label: 'Current fatigue' },
  { id: 'stress', label: 'Current stress' },
  { id: 'energy', label: 'Current energy' },
]
const emptyConditions = () => Object.fromEntries(conditionFields.map(field => [field.id, 'unknown']))
const contextStateDraft = reactive(emptyConditions())
const emptyResearchDraft = () => ({ ...emptyConditions(), contextId: 'self', value: '', note: '', consent: false })
const researchDraft = reactive(emptyResearchDraft())
const researchError = ref('')
const researchLogHeading = ref(null)
const researchQuestions = RESEARCH_QUESTIONS
const researchQuestionId = ref('interruption')
const researchFactor = computed(() => researchQuestions.find(q => q.id === researchQuestionId.value)?.contextFactor || 'timePressure')
const researchInspection = computed(() => executeCapability('research.inspect',{questionId:researchQuestionId.value}))
const researchResults = computed(() => executeCapability('research.summary',{questionId:researchQuestionId.value,factor:researchFactor.value}))
const recentResearchSessions = computed(() => researchSessions.value.filter(s => s.questionId === researchQuestionId.value).slice().sort((a,b) => b.recordedAt.localeCompare(a.recordedAt)).slice(0, 8))
const validationDataQuality = computed(() => executeCapability('evidence.audit'))
const validationEvidence = evidenceOverview()
const validationConstructs = CONSTRUCT_REGISTRY.length
const researchProtocolStudies = STUDY_PROTOCOLS
const researchItemAudit = verifyItemDictionary(ITEM_DICTIONARY)
const itemReviews = ITEM_REVIEWS
const itemReviewMethod = REVIEW_METHOD
const itemReviewSummary = reviewSummary()
const itemArchiveComparison = compareInstrumentSource()
const selectedReviewId = ref('focus')
const selectedItemReview = computed(() => itemReviews.find(item => item.constructId === selectedReviewId.value) || itemReviews[0])
function exportItemReview() {
  downloadResearchJson(executeCapability('export.definition',{definitionId:'itemReview'}), 'neuroprofiler-item-content-review-v7-DRAFT.json')
}
const contextHistory = computed(() => executeCapability('assessment.history',{contextId:contextAssessmentId.value}))
function resetResearchDrafts() {
  generalAssessmentDraft.value={}
  contextAssessmentDraft.value={}
  assessmentError.value=''
  Object.assign(contextStateDraft, emptyConditions())
  Object.assign(researchDraft, emptyResearchDraft())
  researchError.value = ''
  resetFacetDraft()
  facetFilterContext.value='all'
  resetDynamicDraft()
  dynamicContextFilter.value='all'
  planError.value=''
  observeMode.value='moment'
  researchMode.value='plans'
}
function splitConditions(draft) {
  return {
    context: { sensoryLoad: draft.sensoryLoad, socialDemand: draft.socialDemand, timePressure: draft.timePressure },
    state: { fatigue: draft.fatigue, stress: draft.stress, energy: draft.energy },
  }
}
async function openResearchCheckin() {
  const setting = selectedContext.value
  openObservation('linked')
  if (availableContexts.value.some(context => context.id === setting)) researchDraft.contextId = setting
  await nextTick()
  researchLogHeading.value?.focus({ preventScroll: true })
  researchLogHeading.value?.scrollIntoView({ block: 'start' })
}

function recordResearchCheckin() {
  researchError.value = ''
  try {
    workspaceCapabilities.execute('research.record-focused',{
      questionId:researchQuestionId.value,contextId:researchDraft.contextId,value:researchDraft.value,
      ...splitConditions(researchDraft),note:researchDraft.note,consent:researchDraft.consent,
    })
    Object.assign(researchDraft, emptyResearchDraft())
    savedNotice.value = 'Research check-in saved locally'
  } catch (error) { researchError.value = error.message }
}
function deleteResearchCheckin(id) {
  if (!confirm('Delete this research check-in from this browser?')) return
  researchError.value = ''
  try {
    workspaceCapabilities.execute('research.delete-focused',{id,confirmed:true})
    savedNotice.value = 'Research check-in deleted'
  } catch (error) { researchError.value = error.message }
}
const downloadResearchJson=downloadJson
function exportValidationReport() {
  downloadResearchJson(executeCapability('export.definition',{definitionId:'validation'}), 'neuroprofiler-validation-methodology-v5.json')
}
function exportResearchProtocolDraft() {
  downloadResearchJson(executeCapability('export.definition',{definitionId:'protocol'}), 'neuroprofiler-measurement-research-protocol-v6-DRAFT.json')
}
function exportResearchRecords() {
  if (!confirm('Export raw local research records? This file includes exact timestamps, answers, conditions and any notes. Share it only if you choose to.')) return
  downloadResearchJson(executeCapability('export.raw',{confirmed:true}), 'neuroprofiler-private-research-records.json')
}
const contextScores = reactive({})
const contextWeights = reactive({})
const contextAssessmentId = ref('work')
const contextAssessmentIndex = ref(0)
const contextSetupCompleted = ref(false)
const lastCompletedContextId = ref('')
const scores = reactive({ ...defaults })
const selectedContext = ref('self')
const compareContext = ref('work')
const visualContext = ref('self')
const activeGroup = ref('all')
const detailStat = ref(null)
const savedNotice = ref('')
const interpretationFilter = ref('all')
const wearable=reactive({loaded:false,name:'',size:0,updated:'',status:'metadata_only'})

const navItems = [
  { id:'home', label:'Overview', screens:['home'] },
  { id:'map', label:'Profile', screens:['map','worlds','compare','assessment','context-setup','context-assessment'] },
  { id:'observe', label:'Observe', screens:['observe','rhythms'] },
  { id:'patterns', label:'Understand', screens:['patterns','functional-model'] },
  { id:'research', label:'Research', screens:['research','method','about'] },
]
const profilePages=[{id:'map',label:'General map'},{id:'worlds',label:'Contexts'},{id:'compare',label:'Compare profiles'}]
const observePages=[{id:'moment',label:'Current moment'},{id:'facet',label:'Recent experience'},{id:'linked',label:'Focused check-in'}]
const researchPages=[{id:'plans',label:'My observation plans'},{id:'evidence',label:'Instrument & evidence'}]

const currentContext = computed(() => contexts.find(c => c.id === selectedContext.value))
const compared = computed(() => contexts.find(c => c.id === compareContext.value))
const activeProfile = computed(() => profiles.value.find(profile => profile.id === activeProfileId.value))
const comparisonProfiles = computed(() => profiles.value.filter(profile => compareProfileIds.value.includes(profile.id)).slice(0, 5))
const profileColors = ['#ef6a4c', '#2e8b72', '#687cc7', '#dda338', '#9567a4']

const legacyProjection=computed(()=>activeProfile.value?executeCapability('profile.projection',{compareContext:compareContext.value,visualContext:visualContext.value}):legacyReadModel(currentAssessmentProfile(),compareContext.value,visualContext.value))
const contextualScore=(id,contextId)=>legacyProjection.value.values[contextId]?.[id]
const scoreEvidence=(id,contextId='self')=>legacyProjection.value.evidence[contextId]?.[id]||{value:null,origin:'missing',measured:false}
const isContextComplete=id=>Boolean(legacyProjection.value.completeContexts[id])
const acrossContextScore=id=>legacyProjection.value.baselines[id]??null
const hasGeneralEvidence=computed(()=>legacyProjection.value.hasGeneralEvidence)
const availableContexts=computed(()=>legacyProjection.value.availableContexts)
const unfinishedContexts=computed(()=>legacyProjection.value.unfinishedContexts)
const nextContext=computed(()=>legacyProjection.value.nextContext)
const completedContextCount=computed(()=>legacyProjection.value.completedContextCount)
const measuredContexts=computed(()=>legacyProjection.value.measuredContexts)
const contextProgress=computed(()=>legacyProjection.value.contextProgress)
const baselineStats=computed(()=>legacyProjection.value.baselineStats)
const baselineMeanGap=computed(()=>legacyProjection.value.baselineMeanGap)
const widestContextRange=computed(()=>legacyProjection.value.widestContextRange)
const contextDifferences=computed(()=>legacyProjection.value.contextDifferences)
const obviousDifferences=computed(()=>legacyProjection.value.obviousDifferences)
const clearSimilarities=computed(()=>legacyProjection.value.clearSimilarities)
const contextMeasured=computed(()=>legacyProjection.value.contextMeasured)
const contextSpread=computed(()=>legacyProjection.value.contextSpread)
const followUpIndicators=computed(()=>legacyProjection.value.followUpIndicators)
const interpretationPatterns=computed(()=>legacyProjection.value.interpretationPatterns)
const generalInstrument=computed(()=>executeCapability('assessment.describe',{contextId:'self'}))
const contextInstrument=computed(()=>executeCapability('assessment.describe',{contextId:contextAssessmentId.value}))
const activeContextQuestion=computed(()=>contextInstrument.value.items[contextAssessmentIndex.value])
const visibleInterpretationPatterns = computed(() => interpretationPatterns.value.filter(pattern => {
  if (interpretationFilter.value === 'all') return true
  if (interpretationFilter.value === 'context') return pattern.evidence.confidence === 'context' || pattern.extremes
  if (interpretationFilter.value === 'strength') return true
  if (interpretationFilter.value === 'challenge') return true
  return true
}))

const visibleStats = computed(() => activeGroup.value === 'all' ? stats : stats.filter(s => s.group === activeGroup.value))
const standoutStats=computed(()=>legacyProjection.value.standoutStats)
const reloadCost=computed(()=>legacyProjection.value.reloadCost)
const radarStats = ['focus','switching','detail','bigPicture','starting','planning','sociability','sensitivity'].map(id=>stats.find(stat=>stat.id===id))
const groupScores=computed(()=>legacyProjection.value.groupScores)

const anonymousAdjectives = ['Quiet', 'Curious', 'Amber', 'Patient', 'Swift', 'Gentle', 'Bright', 'Hidden', 'Clever', 'Calm', 'Mossy', 'Silver', 'Warm', 'Steady', 'Wild']
const anonymousNouns = ['Kestrel', 'Otter', 'Cedar', 'Comet', 'Badger', 'Finch', 'Willow', 'Fox', 'Harbor', 'Heron', 'Acorn', 'Lynx', 'Meadow', 'Orbit', 'Raven']

function randomIndex(length) {
  if (globalThis.crypto?.getRandomValues) {
    const value = new Uint32Array(1)
    globalThis.crypto.getRandomValues(value)
    return value[0] % length
  }
  return Math.floor(Math.random() * length)
}

function suggestProfileName() {
  for (let attempt = 0; attempt < 20; attempt++) {
    const name = `${anonymousAdjectives[randomIndex(anonymousAdjectives.length)]} ${anonymousNouns[randomIndex(anonymousNouns.length)]}`
    if (!profiles.value.some(profile => profile.name.toLowerCase() === name.toLowerCase())) return name
  }
  return `Private Profile ${profiles.value.length + 1}`
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `profile-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function polarPoint(index, total, radius) {
  const angle = (Math.PI * 2 * index / total) - Math.PI / 2
  return { x: 160 + Math.cos(angle) * radius, y: 160 + Math.sin(angle) * radius }
}

function radarPolygon(contextId, fraction = null) {
  return radarStats.map((stat, index) => {
    const score = fraction === null ? contextualScore(stat.id, contextId) : fraction * 100
    const point = polarPoint(index, radarStats.length, 18 + (score / 100) * 105)
    return `${point.x},${point.y}`
  }).join(' ')
}

function profileRadarPolygon(profile, fraction = null) {
  return radarStats.map((stat, index) => {
    const score = fraction === null ? (profile.scores?.[stat.id] ?? 50) : fraction * 100
    const point = polarPoint(index, radarStats.length, 18 + (score / 100) * 105)
    return `${point.x},${point.y}`
  }).join(' ')
}

function baselineRadarPolygon(fraction = null) {
  return radarStats.map((stat, index) => {
    const score = fraction === null ? (acrossContextScore(stat.id) ?? scores[stat.id]) : fraction * 100
    const point = polarPoint(index, radarStats.length, 18 + score / 100 * 105)
    return `${point.x},${point.y}`
  }).join(' ')
}

const profileGroupScore=legacyGroupScore

function startContextAssessment(contextId) {
  if (!contextSetupCompleted.value) { go('context-setup'); return }
  contextAssessmentId.value = contextId
  contextAssessmentDraft.value={}
  assessmentError.value=''
  Object.assign(contextStateDraft, emptyConditions())
  contextAssessmentIndex.value = 0
  screen.value = 'context-assessment'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function answerContext(value) {
  assessmentError.value=''
  try{
    const instrument=contextInstrument.value
    const item=instrument.items[contextAssessmentIndex.value]
    contextAssessmentDraft.value[item.id]=validateAssessmentAnswer(instrument,item.id,value)
    if(contextAssessmentIndex.value<instrument.items.length-1)contextAssessmentIndex.value++
    else finishContextAssessment()
  }catch(error){assessmentError.value=error.message}
}
function finishContextAssessment() {
  const contextId=contextAssessmentId.value
  if(!confirm('Save the completed context questionnaire in this local profile?'))return
  workspaceCapabilities.execute('assessment.complete',{contextId,answers:contextAssessmentDraft.value,conditions:splitConditions(contextStateDraft),consent:true})
  contextAssessmentDraft.value={}
  lastCompletedContextId.value=contextId
  compareContext.value=contextId
  const remaining=availableContexts.value.find(context=>context.id!=='self'&&!isContextComplete(context.id))
  savedNotice.value=remaining?`${contexts.find(c=>c.id===contextId)?.label} complete · ${remaining.label} is next`:'All available contexts are complete'
  screen.value='worlds'
}
function saveContextSetup(){
  profileError.value=''
  try{
    executeCapability('profile.save-context-setup',{intake:{...contextIntakeDraft},consent:true})
    if(!availableContexts.value.some(c=>c.id===compareContext.value))compareContext.value='friends'
    savedNotice.value='Context setup saved locally'
    screen.value='worlds'
  }catch(e){profileError.value=e.message}
}
function setContextWeight(contextId,value){
  profileError.value=''
  try{executeCapability('profile.set-context-weight',{contextId,weight:Number(value),consent:true})}
  catch(e){profileError.value=e.message}
}

function startJourney() {
  if (!contextSetupCompleted.value) go('context-setup')
  else if (!activeProfile.value?.completed) beginAssessment()
  else if (nextContext.value) startContextAssessment(nextContext.value.id)
  else go('map')
}

function hydrateProfile(target){
  if(!target)throw Error('Local profile not found')
  const view=hydrateProfileView(target)
  for(const [obj,value] of [[scores,view.scores],[assessmentAnswers,view.answers],[contextIntake,view.contextIntake],[contextIntakeDraft,view.contextIntake],[contextAnswers,view.contextAnswers],[contextScores,view.contextScores],[contextWeights,view.contextWeights]])replaceObject(obj,value)
  observations.value=view.observations
  contextSessions.value=view.contextSessions
  researchSessions.value=view.researchSessions
  facetSessions.value=view.facetSessions
  dynamicMoments.value=view.dynamicMoments
  observationPlans.value=view.observationPlans
  dashboardPreferences.value=view.dashboardPreferences
  contextSetupCompleted.value=view.contextSetupCompleted
  dashboardError.value=''
  resetResearchDrafts()
  Object.assign(wearable,{loaded:false,name:'',size:0,updated:'',status:'metadata_only'})
  selectedContext.value='self';visualContext.value='self';compareContext.value=availableContextsFor(contextIntake).find(c=>c.id!=='self')?.id||'self'
  lastCompletedContextId.value=''
  if(['assessment','context-assessment','context-setup'].includes(screen.value))screen.value='home'
  workspaceRevision.value++
}
function publishCollection(next,forceHydrate=false){
  const changed=forceHydrate||activeProfileId.value!==next.activeProfileId
  profiles.value=next.profiles
  activeProfileId.value=next.activeProfileId
  compareProfileIds.value=next.compareProfileIds
  if(changed)hydrateProfile(activeProfile.value)
}
function commitProfileCollection(next,{type}={}){
  profileRepository.write(next)
  publishCollection(next,type==='reset')
  if(type==='reset'){
    try{profileRepository.removeLegacy()}catch{profileError.value='The current collection was reset, but the older legacy storage key could not be removed.'}
  }
}
function profileOperation(id,input){
  profileError.value=''
  try{return executeCapability(id,input)}
  catch(e){profileError.value=e.message;return null}
}
function switchProfile(id){
  if(id===activeProfileId.value){profileMenu.value=false;return}
  if(profileOperation('profiles.switch',{id})){
    profileMenu.value=false
    savedNotice.value='Switched to '+activeProfile.value.name
  }
}

function openCreateProfile() {
  newProfileName.value = suggestProfileName()
  createProfileOpen.value = true
  profileMenu.value = false
}

function regenerateProfileName() {
  newProfileName.value = suggestProfileName()
}

function createProfile(){
  const name=newProfileName.value.trim()||suggestProfileName()
  if(profileOperation('profiles.create',{name})){
    createProfileOpen.value=false
    go('context-setup')
  }
}
function renameActiveProfile(name){
  if(profileOperation('profiles.rename',{name})){
    manageProfileOpen.value=false
    savedNotice.value='Profile renamed'
  }
}

function openManageProfile() {
  editProfileName.value = activeProfile.value?.name || ''
  manageProfileOpen.value = true
  profileMenu.value = false
}

function deleteActiveProfile(){
  if(!activeProfile.value||!confirm('Delete '+activeProfile.value.name+' from this browser?'))return
  if(profileOperation('profiles.delete',{confirmed:true})){
    manageProfileOpen.value=false
    savedNotice.value='Profile deleted'
  }
}
function toggleComparedProfile(id){profileOperation('profiles.compare',{id})}

function go(id) {
  if(screen.value==='assessment'&&id!=='assessment')generalAssessmentDraft.value={}
  if(screen.value==='context-assessment'&&id!=='context-assessment')contextAssessmentDraft.value={}
  assessmentError.value=''
  if(id==='context-setup'&&screen.value!==id)replaceObject(contextIntakeDraft,contextIntake)
  screen.value = id
  mobileMenu.value = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function beginAssessment() {
  generalAssessmentDraft.value={}
  assessmentError.value=''
  assessmentIndex.value = 0
  screen.value = 'assessment'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function answer(value) {
  assessmentError.value=''
  try{
    const instrument=generalInstrument.value
    const item=instrument.items[assessmentIndex.value]
    generalAssessmentDraft.value[item.id]=validateAssessmentAnswer(instrument,item.id,value)
    if(assessmentIndex.value<instrument.items.length-1)assessmentIndex.value++
    else finishAssessment()
  }catch(error){assessmentError.value=error.message}
}
function finishAssessment() {
  if(!confirm('Save the completed questionnaire in this local profile?'))return
  workspaceCapabilities.execute('assessment.complete',{contextId:'self',answers:generalAssessmentDraft.value,consent:true})
  generalAssessmentDraft.value={}
  const upcoming=contextSetupCompleted.value?nextContext.value:null
  savedNotice.value=upcoming?`General map complete · ${upcoming.label} is next`:'Your map has been updated'
  screen.value=upcoming?'worlds':'map'
}
function resetLocal(){
 if(!confirm('Erase every local profile from this browser and restore one anonymous example?'))return
 if(profileOperation('profiles.reset',{name:suggestProfileName(),confirmed:true})){
  screen.value='home'
  savedNotice.value='Local profile erased'
 }
}
function exportProfile(){
 const payload=executeCapability('export.summary')
 downloadJson(payload,'neuroprofile-'+payload.createdDate+'.json')
 savedNotice.value='Private summary exported'
}
function importWearable(event){
 const file=event.target.files?.[0]
 if(file)Object.assign(wearable,describeSelectedFile(file))
}

function openStat(stat) { detailStat.value = stat }

onMounted(()=>{
 try{
  profileRepository=createLocalProfileRepository(window.localStorage)
  const collection=initializeProfiles(profileRepository,{now:new Date().toISOString(),newId:makeId(),name:suggestProfileName()})
  publishCollection(collection,true)
 }catch(error){startupError.value='Local data could not be opened. Existing storage has not been erased or replaced. '+error.message}
})

watch(researchQuestionId, () => { Object.assign(researchDraft, emptyResearchDraft()); researchError.value = '' })
</script>

<template>
  <div v-if="startupError" class="workspace-view" role="alert"><h1>Local workspace unavailable</h1><p>{{ startupError }}</p><p>Keep this browser’s site data intact if you need to recover it.</p></div>
  <div v-else class="app-shell">
    <header class="topbar">
      <button class="brand" @click="go('home')" aria-label="Neuroprofile home">
        <span class="brand-mark"><i></i><i></i><i></i><i></i></span>
        <span>neuroprofile</span>
      </button>
      <nav :class="{ open: mobileMenu }" aria-label="Primary navigation">
        <button v-for="item in navItems" :key="item.id" :class="{ active: item.screens.includes(screen) }" :aria-current="item.screens.includes(screen) ? 'page' : undefined" @click="go(item.id)">{{ item.label }}</button>
      </nav>
      <div class="top-actions">
        <span class="privacy-pill"><span></span> Private by design</span>
        <button class="icon-button menu-button" @click="mobileMenu = !mobileMenu" :aria-expanded="mobileMenu" aria-label="Toggle menu">☰</button>
        <div class="profile-switcher">
          <button class="profile-trigger" @click="profileMenu = !profileMenu" :aria-expanded="profileMenu" aria-haspopup="menu">
            <span>{{ activeProfile?.name?.charAt(0) || 'P' }}</span><b>{{ activeProfile?.name || 'Profile' }}</b><i>⌄</i>
          </button>
          <div v-if="profileMenu" class="profile-menu" role="menu">
            <small>Profiles on this device</small>
            <button v-for="profile in profiles" :key="profile.id" :class="{ active: profile.id === activeProfileId }" @click="switchProfile(profile.id)">
              <span>{{ profile.name.charAt(0) }}</span><b>{{ profile.name }}</b><i>{{ profile.id === activeProfileId ? '✓' : '' }}</i>
            </button>
            <div class="profile-menu-actions">
              <button @click="openCreateProfile">＋ Add profile</button>
              <button @click="openManageProfile">Manage current</button>
              <button @click="profileMenu=false;go('compare')">Compare profiles</button>
            </div>
          </div>
        </div>
      </div>
    </header>

    <main>
      <p v-if="profileError" class="assessment-note" role="alert">{{ profileError }}</p>
      <nav v-if="['map','worlds','compare'].includes(screen)" class="workspace-subnav" aria-label="Profile views"><button v-for="page in profilePages" :key="page.id" :class="{active:screen===page.id}" :aria-current="screen===page.id?'page':undefined" @click="go(page.id)">{{ page.label }}</button></nav>
      <section v-if="screen === 'home'" class="home-view workspace-home">
        <PersonalDashboard v-if="dashboardData" :key="activeProfileId" :profile-name="activeProfile?.name || 'Local profile'" :data="dashboardData" :preferences="dashboardPreferences" :contexts="availableContexts" :instrument="dashboardInstrument" :activities="dynamicActivities" :record-moment="recordDashboardMoment" :storage-error="dashboardError" @preferences="saveDashboardPreferences" @action="dashboardAction" @refresh="dashboardRefresh++" />
        <p v-else>Loading local profile…</p>
      </section>

      <section v-else-if="screen === 'assessment'" class="assessment-view">
        <div class="assessment-top">
          <button class="back-link" @click="go('home')">← Leave without saving</button>
          <span>{{ assessmentIndex + 1 }} of {{ questions.length }}</span>
        </div>
        <div class="progress"><i :style="{ width: `${((assessmentIndex + 1) / questions.length) * 100}%` }"></i></div>
        <div class="question-panel">
          <div class="question-meta">{{ stats.find(s => s.id === questions[assessmentIndex].stat)?.label }} · General self</div>
          <QuestionInteraction :item="generalInstrument.items[assessmentIndex]" :instruction="generalInstrument.instruction" :final="assessmentIndex===generalInstrument.items.length-1" @answer="answer" />
          <p v-if="assessmentError" role="alert">{{ assessmentError }}</p>
          <button v-if="assessmentIndex > 0" class="text-button previous" @click="assessmentIndex--">← Previous question</button>
        </div>
        <p class="assessment-note">These behaviourally anchored scenarios reduce abstract scale interpretation, but they remain self-report. The prototype is descriptive, non-diagnostic and not yet psychometrically validated.</p>
      </section>

      <section v-else-if="screen === 'context-setup'" class="context-setup-view">
        <div class="page-intro"><p class="eyebrow">Step 1 · Recommended before the assessments</p><h1>First, describe<br><em>your worlds.</em></h1><p>Only broad categories are requested. They decide which context maps are relevant and help the scenarios resemble your life—without asking for employers, schools, addresses or names.</p></div>
        <div class="context-intake-grid">
          <label v-for="field in contextIntakeFields" :key="field.id"><span>{{ field.label }}</span><select v-model="contextIntakeDraft[field.id]"><option v-for="option in field.options" :key="option[0]" :value="option[0]">{{ option[1] }}</option></select></label>
        </div>
        <div class="setup-summary"><div><span class="section-kicker">Your tailored route</span><h2>{{ availableContexts.filter(c=>c.id!=='self').length }} context assessments match this profile</h2><p>You can change this setup later. Each setting is scored separately, and after every completed assessment the next unfinished one will be suggested.</p></div><button class="primary large" @click="saveContextSetup">Save & show first assessment →</button></div>
      </section>

      <section v-else-if="screen === 'context-assessment'" class="assessment-view context-question-view">
        <div class="assessment-top"><button class="back-link" @click="go('worlds')">← Leave without saving</button><span>{{ contexts.find(c=>c.id===contextAssessmentId)?.label }} · {{ contextAssessmentIndex + 1 }} of {{ contextQuestionStats.length }}</span></div>
        <div class="progress"><i :style="{ width: `${((contextAssessmentIndex + 1) / contextQuestionStats.length) * 100}%` }"></i></div>
        <div class="question-panel">
          <div class="question-meta">{{ stats.find(s => s.id === activeContextQuestion.stat)?.label }} · {{ contexts.find(c=>c.id===contextAssessmentId)?.label }}</div>
          <QuestionInteraction :item="activeContextQuestion" :instruction="contextInstrument.instruction" :setting-description="contextInstrument.settingDescription" :final="contextAssessmentIndex===contextInstrument.items.length-1" @answer="answerContext">
          <div v-if="contextAssessmentIndex === 0" class="assessment-note research-fields">
            <b>Optional current conditions</b>
            <p>These describe conditions when answering, not necessarily throughout the six-month recall period. Unknown is fine.</p>
            <label v-for="field in conditionFields" :key="field.id">{{ field.label }}
              <select v-model="contextStateDraft[field.id]">
                <option value="unknown">Not specified</option><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
              </select>
            </label>
          </div>
          </QuestionInteraction>
          <p v-if="assessmentError" role="alert">{{ assessmentError }}</p>
          <button v-if="contextAssessmentIndex > 0" class="text-button previous" @click="contextAssessmentIndex--">← Previous question</button>
        </div>
        <p v-if="contextHistory.length" class="assessment-note">Repeated recorded answers in this context: {{ contextHistory.length }} constructs. These are descriptive reports, not evidence of a cause.</p>
        <p class="assessment-note">The scenario is tailored from broad context information. It still measures retrospective self-perception; repeated in-the-moment check-ins can provide a stronger estimate later.</p>
      </section>

      <section v-else-if="screen === 'map'" class="dashboard-view">
        <div class="dashboard-heading">
          <div><p class="eyebrow">Profile · original exploratory questionnaire</p><h1>A whole person,<br><em>not a label.</em></h1><p>These are legacy ordinal self-report codes and illustrative defaults where answers are missing; not measured capacities or percentiles.</p></div>
          <div class="heading-actions"><button class="secondary" @click="go('patterns')">Understand reported patterns</button><button class="secondary" @click="beginAssessment">Retake map</button><button class="primary" @click="exportProfile">Export JSON ↓</button></div>
        </div>
        <div class="summary-card">
          <div class="summary-copy">
            <span class="summary-label">Your signature pattern</span>
            <h2>{{ hasGeneralEvidence ? 'Your reported tendencies' : 'Illustrative profile' }}</h2>
            <p>{{ hasGeneralEvidence ? 'These are your highest current general self-report scores, not measured neurological abilities or a ranking of your strengths.' : 'Unanswered dimensions use illustrative values. Complete the guided map before treating the profile as personal evidence.' }}</p>
            <div class="evidence-line"><span>Based on</span><b v-for="stat in standoutStats" :key="stat.id">{{ stat.label }} {{ scores[stat.id] }}</b></div>
          </div>
          <div class="summary-rings">
            <div v-for="(stat, i) in standoutStats" :key="stat.id" class="ring" :style="{ '--score': scores[stat.id], '--ring': groups.find(g => g.id === stat.group)?.color, '--i': i }">
              <span>{{ stat.label }}</span><b>{{ scores[stat.id] }}</b>
            </div>
          </div>
        </div>

        <div class="visual-section">
          <div class="visual-heading">
            <div><span class="section-kicker">Your profile, as a shape</span><h2>A web of tendencies—not a score to maximise.</h2></div>
            <div class="visual-contexts" aria-label="Choose visualised context">
              <button v-for="context in contexts" :key="context.id" :class="{ active: visualContext === context.id }" @click="visualContext = context.id">{{ context.label }}</button>
            </div>
          </div>
          <div class="visual-grid">
            <article class="radar-card">
              <div class="chart-title"><div><span>Personality web</span><h3>{{ contexts.find(c => c.id === visualContext)?.label }}</h3></div><div class="radar-legend"><span v-if="visualContext !== 'self'"><i class="base"></i>General</span><span><i></i>{{ contexts.find(c => c.id === visualContext)?.label }}</span></div></div>
              <div class="radar-wrap">
                <svg viewBox="0 0 320 320" role="img" :aria-label="`Profile web for ${contexts.find(c => c.id === visualContext)?.label}`">
                  <polygon v-for="level in [.25,.5,.75,1]" :key="level" :points="radarPolygon('self', level)" class="radar-gridline" />
                  <line v-for="(_, index) in radarStats" :key="`axis-${index}`" x1="160" y1="160" :x2="polarPoint(index, radarStats.length, 123).x" :y2="polarPoint(index, radarStats.length, 123).y" class="radar-axis" />
                  <polygon v-if="visualContext !== 'self'" :points="radarPolygon('self')" class="radar-shape radar-base" />
                  <polygon :points="radarPolygon(visualContext)" class="radar-shape radar-current" />
                  <circle v-for="(stat,index) in radarStats" :key="`dot-${stat.id}`" :cx="polarPoint(index, radarStats.length, 18 + contextualScore(stat.id, visualContext) / 100 * 105).x" :cy="polarPoint(index, radarStats.length, 18 + contextualScore(stat.id, visualContext) / 100 * 105).y" r="3.5" class="radar-dot" />
                  <text v-for="(stat,index) in radarStats" :key="`label-${stat.id}`" :x="polarPoint(index, radarStats.length, 145).x" :y="polarPoint(index, radarStats.length, 145).y" :text-anchor="polarPoint(index, radarStats.length, 145).x < 145 ? 'end' : polarPoint(index, radarStats.length, 145).x > 175 ? 'start' : 'middle'" dominant-baseline="middle" class="radar-label">{{ stat.label }}</text>
                </svg>
              </div>
              <p class="chart-note">Distance from the centre shows the current estimate for each independent dimension. A larger area does not mean a better profile.</p>
              <div class="sr-only"><span v-for="stat in radarStats" :key="`accessible-${stat.id}`">{{ stat.label }}: {{ contextualScore(stat.id, visualContext) }}. </span></div>
            </article>

            <article class="domain-card">
              <div class="chart-title"><div><span>Domain overview</span><h3>Five parts of the map</h3></div></div>
              <div class="domain-orbits">
                <button v-for="(group,index) in groupScores" :key="group.id" class="domain-bubble" :style="{ '--domain': group.color, '--value': group.value, '--index': index }" @click="activeGroup=group.id">
                  <span>{{ group.label }}</span><b>{{ group.value }}</b><small>{{ group.id === 'fit' ? 'preference' : 'average' }}</small>
                </button>
                <div class="domain-center"><span>your</span><b>map</b></div>
              </div>
              <p class="chart-note">These rings summarise related stats for navigation. Open a domain to see the individual dimensions; the average is not a clinical or normative score.</p>
            </article>
          </div>
        </div>

        <div class="filter-row">
          <div class="group-tabs"><button :class="{active:activeGroup==='all'}" @click="activeGroup='all'">All stats</button><button v-for="group in groups" :key="group.id" :class="{active:activeGroup===group.id}" @click="activeGroup=group.id"><i :style="{background:group.color}"></i>{{ group.label }}</button></div>
          <span>Tap a stat to understand it</span>
        </div>
        <div class="stats-grid">
          <button v-for="stat in visibleStats" :key="stat.id" class="stat-card" @click="openStat(stat)">
            <div class="stat-head"><span class="stat-symbol" :style="{color:groups.find(g=>g.id===stat.group)?.color}">{{ stat.group === 'thinking' ? '◉' : stat.group === 'doing' ? '↗' : stat.group === 'connecting' ? '◇' : stat.group === 'regulation' ? '≈' : '✦' }}</span><span class="stat-kind">{{ stat.group === 'fit' ? 'Preference' : 'Trait' }}</span><b>{{ scores[stat.id] }}</b></div>
            <h3>{{ stat.label }}</h3><p>{{ stat.description }}</p>
            <div class="stat-track"><i :style="{ width: scores[stat.id] + '%', background: groups.find(g=>g.id===stat.group)?.color }"></i></div>
            <div class="stat-ends"><span>{{ stat.low }}</span><span>{{ stat.high }}</span></div>
          </button>
        </div>

        <div class="insight-row">
          <article class="insight-card dark"><span>Context insight</span><h3>Explore whether interruptions affect the way you regain your focus.</h3><button @click="go('worlds')">Explore different worlds →</button></article>
          <article class="insight-card paper"><span>Energy economy</span><h3>Explore how your experiences vary with purpose, autonomy and recovery.</h3><button @click="go('rhythms')">Open observed rhythms →</button></article>
        </div>
      </section>

      <section v-else-if="screen === 'patterns'" class="patterns-view">
        <div class="patterns-hero"><div><p class="eyebrow">Interpretation layer</p><h1>Understand your<br><em>reported patterns.</em></h1><p>Each pattern combines several results and shows both sides of the same tendency. These are hypotheses to test against experience—not verdicts, diagnoses or predictions of success.</p></div><div class="interpretation-status"><span>Evidence currently available</span><b>{{ activeProfile?.completed ? 'General self' : 'No completed general map' }}</b><b>{{ measuredContexts.length }} measured context{{ measuredContexts.length===1?'':'s' }}</b><small>{{ measuredContexts.length >= 2 ? 'Multiple reported contexts are available; interpretation remains exploratory.' : 'Complete two or more contexts to explore reported differences.' }}</small></div></div>

        <div v-if="!activeProfile?.completed && !measuredContexts.length" class="patterns-empty"><span>Start with evidence</span><h2>Complete the guided mapping before interpreting results.</h2><p>Strengths and challenges should not be inferred from the example scores shown in an unfinished profile.</p><button class="primary" @click="startJourney">Start guided mapping →</button></div>
        <template v-else>
          <div class="interpretation-controls"><div><button v-for="filter in [{id:'all',label:'Balanced view'},{id:'strength',label:'Strengths'},{id:'challenge',label:'Challenges'},{id:'context',label:'Context shifts'}]" :key="filter.id" :class="{active:interpretationFilter===filter.id}" @click="interpretationFilter=filter.id">{{ filter.label }}</button></div><span>{{ visibleInterpretationPatterns.length }} exploratory patterns suggested</span></div>

          <div class="pattern-cards">
            <article v-for="pattern in visibleInterpretationPatterns" :key="pattern.id" class="pattern-card" :class="[`confidence-${pattern.evidence.confidence}`, `view-${interpretationFilter}`]">
              <div class="pattern-card-head"><span>{{ pattern.icon }}</span><div><small>{{ pattern.evidence.label }}</small><h2>{{ pattern.title }}</h2></div></div>
              <div class="pattern-two-sides">
                <section v-if="interpretationFilter!=='challenge'"><span>Potential strength</span><p>{{ pattern.strength }}</p></section>
                <section v-if="interpretationFilter!=='strength'"><span>Possible challenge</span><p>{{ pattern.challenge }}</p></section>
              </div>
              <div v-if="pattern.extremes" class="pattern-context-note"><b>Context signal</b><p>{{ stats.find(s=>s.id===pattern.extremes.id)?.label }} is {{ pattern.extremes.data.gap }} points higher in {{ pattern.extremes.data.high.context.label.toLowerCase() }} than {{ pattern.extremes.data.low.context.label.toLowerCase() }}. Treat the setting as part of the pattern.</p></div>
              <div class="pattern-supports"><span>Conditions worth testing</span><ul><li v-for="support in pattern.supports" :key="support">{{ support }}</li></ul></div>
              <div class="pattern-evidence"><span v-for="statId in pattern.stats" :key="statId">{{ stats.find(s=>s.id===statId)?.label }} <b>{{ resultScore(statId) }}</b></span></div>
              <p class="pattern-watch"><b>Keep in mind:</b> {{ pattern.watch }}</p>
            </article>
          </div>

          <div v-if="nextContext" class="interpretation-next"><div><span class="section-kicker">Improve this interpretation</span><h2>Measure {{ nextContext.label.toLowerCase() }} next.</h2><p>Another completed context can show whether these patterns remain stable, intensify or reverse in that setting.</p></div><button class="primary" @click="startContextAssessment(nextContext.id)">Start next context →</button></div>

          <div class="interpretation-method"><div><span class="section-kicker">How these statements are made</span><h2>No score is inherently a strength or a problem.</h2></div><div><p>Cards appear only when a combination crosses a provisional rule. General self provides an early indication; measured contexts show whether it repeats or varies. A challenge describes likely friction under certain demands—not a defect in the person.</p><p>The interpretation follows a person–environment-fit and strengths-based direction. Public use still requires validation of thresholds, false-positive testing, lived-experience review and clear governance for consequential use.</p><div><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9978378/" target="_blank" rel="noreferrer">Strengths-based environments ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8584340/" target="_blank" rel="noreferrer">Sensitivity in supportive and difficult settings ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10430771/" target="_blank" rel="noreferrer">Neurodiversity-affirming framework ↗</a></div></div></div>
        </template>

        <section class="interpretation-method research-workspace" aria-label="Research hypotheses">
          <div><span class="section-kicker">Research workspace · candidate explanations</span><h2>Questions to test, not conclusions</h2><p>Choose a question to inspect competing explanations. None is inferred, ranked or validated by these self-reports.</p></div>
          <div>
            <label for="research-question">Research question</label>
            <select id="research-question" v-model="researchQuestionId"><option v-for="question in researchQuestions" :key="question.id" :value="question.id">{{ question.title }}</option></select>
            <p><b>Candidate family:</b> {{ researchInspection.mechanismFamily.label }} (conceptual, not measured)</p>
            <p><b>Available retrospective observations:</b> {{ researchInspection.evidence.observationCount }} across {{ researchInspection.evidence.distinctContexts }} context(s). {{ researchInspection.evidence.contextSessionsWithFactor }} context sessions record the relevant factor. Historical records are not linked by timestamps.</p>
            <article v-for="alternative in researchInspection.alternatives" :key="alternative.id" class="research-alternative">
              <b>{{ alternative.label }} · untested</b>
              <p>{{ alternative.explanation }}</p><p><b>Testable prediction:</b> {{ alternative.prediction }}</p>
            </article>
            <p><small>These are conceptual possibilities, not personalized causal explanations. Retrospective self-report cannot identify neural mechanisms.</small></p>
          </div>
        </section>

        <section class="interpretation-method research-workspace" aria-label="Individual functional model">
          <div><span class="section-kicker">Individual functional model · candidate relations</span><h2>Explore how experiences may relate.</h2><p>Inspect competing explanations and the actual observations available to investigate them. This is not a fitted model or a recommendation about how you should function.</p></div>
          <div><button class="primary" @click="go('functional-model')">Open functional model →</button></div>
        </section>

        <div class="workspace-privacy"><p><b>Want to investigate a particular question?</b> You can choose a prospective observation plan, without trying to change your behavior.</p><button class="secondary" @click="openResearch('plans')">Explore research plans →</button></div>
      </section>

      <section v-else-if="screen === 'observe'" class="workspace-view">
        <div class="page-intro"><p class="eyebrow">Observe · your local log</p><h1>Notice your<br><em>changing experience.</em></h1><p>Record only what interests you. Current moments, recent experiences and focused check-ins use different instruments and stay separate.</p></div>
        <nav class="workspace-subnav" aria-label="Observation instrument"><button v-for="page in observePages" :key="page.id" :class="{active:observeMode===page.id}" :aria-pressed="observeMode===page.id" @click="observeMode=page.id">{{ page.label }}</button><button @click="go('rhythms')">Wearable exploration</button></nav>
        <section v-if="observeMode === 'moment'" class="interpretation-method research-workspace" aria-label="Individual dynamics pilot">
          <div>
            <span class="section-kicker">Individual dynamics · unvalidated pilot</span>
            <h2>How does your experience change over time?</h2>
            <p>Record your current state at different moments, rather than estimating a typical day. Nothing is collected automatically. These are separate momentary self-reports, not inferred brain states.</p>
            <p>Compare actual recorded moments and simultaneous responses. No missing observations are filled in, and no energy or recovery predictions are generated.</p>
          </div>
          <div>
            <form class="research-alternative" @submit.prevent="recordDynamicMoment">
              <h3>How are things right now?</h3>
              <p>Answer about the present moment, not a past activity. Each entry receives the recording time from your device.</p>
              <label>Setting
                <select v-model="dynamicDraft.contextId"><option v-for="context in availableContexts" :key="context.id" :value="context.id">{{ context.label }}</option></select>
              </label>
              <label>Current activity
                <select v-model="dynamicDraft.activity"><option v-for="activity in dynamicActivities" :key="activity" :value="activity">{{ activity }}</option></select>
              </label>
              <fieldset v-for="field in dynamicFields" :key="field.id" class="facet-item">
                <legend>{{ field.label }} · {{ field.kind }}</legend>
                <label :for="'moment-'+field.id">{{ field.question }}</label>
                <select :id="'moment-'+field.id" v-model="dynamicDraft.answers[field.id]">
                  <option :value="undefined">Not answered (optional)</option>
                  <option v-for="option in field.options" :key="option.id" :value="option.id">{{ option.label }}</option>
                </select>
              </fieldset>
              <label>Optional note<textarea v-model="dynamicDraft.note" maxlength="1000" rows="2"></textarea></label>
              <label class="research-consent"><input type="checkbox" v-model="dynamicDraft.consent" /> I consent to saving this entry on this device.</label>
              <button type="submit" class="primary" :disabled="!dynamicDraft.consent">Save current moment</button>
              <p v-if="dynamicError" role="alert">{{ dynamicError }}</p>
            </form>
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

        <section v-else-if="observeMode === 'facet'" class="interpretation-method research-workspace" aria-label="Multidimensional measurement pilot">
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

        <section v-else-if="observeMode === 'linked'" class="interpretation-method research-workspace" aria-label="Personal research log">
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
        <div class="workspace-privacy"><p>Observations stay in the active profile. Raw export includes precise times, answers and any personal notes.</p><button class="secondary" @click="exportResearchRecords">Export private observation records</button></div>
      </section>

      <section v-else-if="screen === 'research'" class="workspace-view">
        <div class="page-intro"><p class="eyebrow">Research · optional personal inquiry</p><h1>Follow the questions<br><em>that matter to you.</em></h1><p>Choose what you want to understand. Collecting additional information is optional and is never a condition for using your profile.</p></div>
        <nav class="workspace-subnav" aria-label="Research views"><button v-for="page in researchPages" :key="page.id" :class="{active:researchMode===page.id}" :aria-pressed="researchMode===page.id" @click="researchMode=page.id">{{ page.label }}</button><button @click="go('method')">Methods and privacy</button></nav>
        <ObservationDesign v-if="researchMode === 'plans'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :contexts="availableContexts" :storage-error="planError" @save="saveObservationPlan" @stop="endObservationPlan" @delete="deleteObservationPlan" @observe="openObservation('moment')" />
        <template v-else>
        <section class="interpretation-method research-workspace" aria-label="Scientific validation status">
          <div><span class="section-kicker">Scientific foundation · evidence status</span><h2>What has—and has not—been validated?</h2><p>The 0–100 values are exploratory self-reports, not clinical or neural measurements, normative percentiles or diagnostic scores.</p></div>
          <div>
            <p><b>{{ validationConstructs }} exploratory constructs</b> · <b>{{ validationEvidence.counts.not_evaluated }} of {{ validationEvidence.totalDomains }} validation domains not yet evaluated.</b></p>
            <p>Content validity, response processes, internal structure, reliability, measurement invariance, external relations and consequences of use.</p>
            <p><b>Local data-quality check:</b> {{ validationDataQuality.observations.usable }} usable of {{ validationDataQuality.observations.recorded }} raw self-reports; {{ validationDataQuality.observations.excluded }} excluded; {{ validationDataQuality.observations.legacy }} migrated legacy reports.</p>
            <p><b>Explicitly linked research sessions:</b> {{ validationDataQuality.linkedResearch.structurallyLinked }} of {{ validationDataQuality.linkedResearch.recorded }}.</p>
            <p><small>These counts describe provenance and structure, not accuracy, reliability or validity. More entries do not validate the instrument.</small></p>
            <button class="secondary" @click="exportValidationReport">Export methodology and quality summary (JSON)</button>
          </div>
        </section>

        <section class="interpretation-method research-workspace" aria-label="Research protocol planning">
          <div><span class="section-kicker">Measurement research · planning only</span><h2>How could these items be tested?</h2><p>Five proposed studies. None is preregistered, approved, executed or used to upgrade validity.</p></div>
          <div>
            <p><b>{{ researchProtocolStudies.length }} draft studies</b> · <b>{{ researchItemAudit.recorded }} item definitions</b> · {{ researchItemAudit.incompleteWording.length }} missing general item wordings or options.</p>
            <p>General item wording and context templates are taken from the live instrument. V7 archives the source definitions separately; a reviewed administration and scoring version is still required before participant research.</p>
            <ul><li v-for="study in researchProtocolStudies" :key="study.id"><b>{{ study.id }} · {{ study.title }}</b> — {{ study.objective }}</li></ul>
            <p><small>Draft protocols are planning aids, not ethics approval, preregistration or proof of reliability or validity.</small></p>
            <button class="secondary" @click="exportResearchProtocolDraft">Export draft research protocol (JSON)</button>
          </div>
        </section>

        <section class="interpretation-method research-workspace" aria-label="Preliminary item content review">
          <div>
            <span class="section-kicker">Measurement research · source-based design review</span>
            <h2>What does each question actually ask?</h2>
            <p>Inspect the original item and possible alternative interpretations. The live questionnaire has not changed. This is a preliminary design critique, not an independent content-validity study or a judgment about a person.</p>
            <p><b>{{ itemReviewSummary.count }} general items reviewed</b> · {{ itemReviewSummary.separateFacets }} flagged for separating facets · {{ itemReviewSummary.refineScope }} flagged for clarifying scope.</p>
          </div>
          <div>
            <p><b>Source archive:</b> {{ itemArchiveComparison.archive.instrumentVersion }} · {{ itemArchiveComparison.matchesArchivedDefinitions ? 'Live data definitions match the archived version' : 'Definitions differ — review required' }}. This does not verify administration or scoring.</p>
            <label for="item-review-select">Choose a general item</label>
            <select id="item-review-select" v-model="selectedReviewId">
              <option v-for="item in itemReviews" :key="item.constructId" :value="item.constructId">{{ stats.find(stat => stat.id === item.constructId)?.label || item.constructId }}</option>
            </select>
            <article v-if="selectedItemReview" class="research-alternative">
              <p><b>Original question</b><br>{{ selectedItemReview.originalQuestion }}</p>
              <details><summary>Original response options (ordinal codes)</summary>
                <ol><li v-for="option in selectedItemReview.originalOptions" :key="option.value"><b>{{ option.label }} ({{ option.value }})</b> — {{ option.detail }}</li></ol>
              </details>
              <p><b>Scope in this scenario:</b> {{ selectedItemReview.observedScope }}</p>
              <p><b>Possible design concern:</b> {{ selectedItemReview.designConcern }}</p>
              <p><b>Proposed investigation:</b> {{ selectedItemReview.proposedInvestigation }}</p>
              <p><b>Example cognitive-interview question:</b> {{ selectedItemReview.interviewProbe }}</p>
              <p><small>Relevance, comprehensiveness and comprehensibility remain formally unevaluated.</small></p>
            </article>
            <details><summary>Cross-cutting limitations and review sources</summary>
              <ul><li v-for="limitation in itemReviewMethod.commonLimitations" :key="limitation">{{ limitation }}</li></ul>
              <ul><li v-for="source in itemReviewMethod.sources" :key="source.url"><a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }}</a> — {{ source.role }}</li></ul>
            </details>
            <p>The contextual templates are archived, but their individual instantiations and equivalence across settings still need separate investigation.</p>
            <button class="secondary" @click="exportItemReview">Export preliminary item review (JSON)</button>
          </div>
        </section>
        </template>
      </section>

      <FunctionalModel v-else-if="screen === 'functional-model'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @back="go('patterns')" />
      <section v-else-if="screen === 'compare'" class="compare-profiles-view">
        <div class="page-intro compare-intro"><p class="eyebrow">Profiles on this device</p><h1>Different maps.<br><em>One clear view.</em></h1><p>Compare patterns without ranking people. Select up to five locally stored profiles; names can be real, nicknames or anonymous suggestions.</p></div>
        <div class="compare-controls">
          <div><span class="section-kicker">Shown in comparison</span><p>{{ comparisonProfiles.length }} of {{ Math.min(profiles.length, 5) }} selected</p></div>
          <div class="profile-chips">
            <button v-for="(profile,index) in profiles" :key="profile.id" :class="{ selected: compareProfileIds.includes(profile.id) }" @click="toggleComparedProfile(profile.id)">
              <i :style="{ background: profileColors[index % profileColors.length] }"></i>{{ profile.name }} <span>{{ compareProfileIds.includes(profile.id) ? '✓' : '+' }}</span>
            </button>
            <button class="add-chip" @click="openCreateProfile">＋ New profile</button>
          </div>
        </div>

        <div class="comparison-dashboard">
          <article class="comparison-radar-card">
            <div class="chart-title"><div><span>Overlay view</span><h3>Personality webs</h3></div></div>
            <div class="radar-wrap">
              <svg viewBox="0 0 320 320" role="img" aria-label="Overlaid personality webs for selected profiles">
                <polygon v-for="level in [.25,.5,.75,1]" :key="level" :points="radarPolygon('self', level)" class="radar-gridline" />
                <line v-for="(_, index) in radarStats" :key="`compare-axis-${index}`" x1="160" y1="160" :x2="polarPoint(index, radarStats.length, 123).x" :y2="polarPoint(index, radarStats.length, 123).y" class="radar-axis" />
                <polygon v-for="(profile,index) in comparisonProfiles" :key="profile.id" :points="profileRadarPolygon(profile)" class="profile-radar-shape" :style="{ stroke: profileColors[profiles.findIndex(p => p.id === profile.id) % profileColors.length], fill: profileColors[profiles.findIndex(p => p.id === profile.id) % profileColors.length] }" />
                <text v-for="(stat,index) in radarStats" :key="`compare-label-${stat.id}`" :x="polarPoint(index, radarStats.length, 145).x" :y="polarPoint(index, radarStats.length, 145).y" :text-anchor="polarPoint(index, radarStats.length, 145).x < 145 ? 'end' : polarPoint(index, radarStats.length, 145).x > 175 ? 'start' : 'middle'" dominant-baseline="middle" class="radar-label">{{ stat.label }}</text>
              </svg>
            </div>
            <div class="profile-legend"><span v-for="profile in comparisonProfiles" :key="profile.id"><i :style="{ background: profileColors[profiles.findIndex(p => p.id === profile.id) % profileColors.length] }"></i>{{ profile.name }}</span></div>
            <p class="chart-note">Overlaps show similarity on these eight dimensions. Shape and area do not represent overall ability, value or compatibility.</p>
          </article>

          <article class="domain-comparison-card">
            <div class="chart-title"><div><span>Exact overview</span><h3>Domain patterns</h3></div></div>
            <div class="domain-compare-list">
              <div v-for="group in groups" :key="group.id" class="domain-compare-row">
                <div><b>{{ group.label }}</b><small>{{ group.id === 'fit' ? 'preference' : 'descriptive average' }}</small></div>
                <div class="profile-domain-bars">
                  <div v-for="profile in comparisonProfiles" :key="profile.id"><span>{{ profile.name }}</span><i><b :style="{ width: profileGroupScore(profile, group.id) + '%', background: profileColors[profiles.findIndex(p => p.id === profile.id) % profileColors.length] }"></b></i><strong>{{ profileGroupScore(profile, group.id) }}</strong></div>
                </div>
              </div>
            </div>
          </article>
        </div>

        <div class="profile-overview-grid">
          <article v-for="(profile,index) in comparisonProfiles" :key="profile.id">
            <div class="profile-card-head"><span :style="{ background: profileColors[profiles.findIndex(p => p.id === profile.id) % profileColors.length] }">{{ profile.name.charAt(0) }}</span><div><h3>{{ profile.name }}</h3><small>{{ profile.completed ? 'Assessment completed' : 'Example / unfinished map' }}</small></div></div>
            <p>Strongest current signals</p>
            <div class="profile-highlights"><span v-for="stat in [...stats].sort((a,b)=>(profile.scores?.[b.id]??50)-(profile.scores?.[a.id]??50)).slice(0,3)" :key="stat.id">{{ stat.label }} <b>{{ profile.scores?.[stat.id] ?? 50 }}</b></span></div>
            <button class="secondary" @click="switchProfile(profile.id);go('map')">Open this map →</button>
          </article>
        </div>
        <p class="comparison-boundary"><b>Keep comparisons humane.</b> These are self-report estimates for conversation and reflection—not rankings, diagnoses, hiring evidence or predictions of relationship success.</p>
      </section>

      <section v-else-if="screen === 'worlds'" class="worlds-view">
        <div class="page-intro context-page-head"><div><p class="eyebrow">Your context layer</p><h1>You contain<br><em>different worlds.</em></h1><p>Variation is not inconsistency. It shows which qualities become available, required or costly around different people and situations.</p></div><button class="secondary" @click="go('context-setup')">Edit context setup</button></div>
        <div class="journey-guide" :class="{needsSetup:!contextSetupCompleted}">
          <div class="journey-progress"><span :class="{done:contextSetupCompleted}"><i>{{ contextSetupCompleted ? '✓' : '1' }}</i><b>Describe your worlds</b><small>{{ contextSetupCompleted ? 'Complete' : 'Recommended first step' }}</small></span><span :class="{done:contextProgress.completed>0}"><i>{{ contextProgress.completed ? '✓' : '2' }}</i><b>Measure each context</b><small>{{ contextProgress.completed }} of {{ contextProgress.total }} complete</small></span><span :class="{done:contextProgress.completed>=2}"><i>{{ contextProgress.completed>=2 ? '✓' : '3' }}</i><b>Compare patterns</b><small>Useful after two contexts</small></span></div>
          <div class="journey-meter"><i :style="{width: contextSetupCompleted ? `${20 + contextProgress.percentage * .8}%` : '4%'}"></i></div>
          <div v-if="!contextSetupCompleted" class="journey-next"><div><span>Recommended now</span><h2>Describe your worlds before answering context questions.</h2><p>This determines which settings apply and gives the questions realistic details without collecting identifying information.</p></div><button class="primary" @click="go('context-setup')">Describe my worlds →</button></div>
          <div v-else-if="!activeProfile?.completed" class="journey-next"><div><span>Recommended first assessment</span><h2>Create the general-self reference map.</h2><p>This gives every later context a consistent baseline. After completion, the first applicable world will be suggested automatically.</p></div><button class="primary" @click="beginAssessment">Measure general self →</button></div>
          <div v-else-if="nextContext" class="journey-next"><div><span>{{ lastCompletedContextId ? `${contexts.find(c=>c.id===lastCompletedContextId)?.label} complete · next step` : 'Recommended next assessment' }}</span><h2>Continue with {{ nextContext.label.toLowerCase() }}.</h2><p>{{ nextContext.description }} · Twelve recognisable situations, approximately four minutes.</p></div><button class="primary" @click="startContextAssessment(nextContext.id)">Start {{ nextContext.label.toLowerCase() }} →</button></div>
          <div v-else class="journey-next complete"><div><span>Context set complete</span><h2>All applicable worlds have been measured.</h2><p>You can now compare shapes, revisit a context, or add short check-ins over time.</p></div><button class="secondary" @click="openResearchCheckin">Add a check-in</button></div>
        </div>
        <div v-if="measuredContexts.length" class="baseline-panel">
          <div class="baseline-summary"><span class="section-kicker">Across-context baseline</span><h2>Your measured-worlds reference</h2><p>A weighted average of completed context assessments. It describes reported expression across measured settings; General self remains your separately measured self-perception.</p><div class="baseline-facts"><span><b>{{ measuredContexts.length }}</b> measured context{{ measuredContexts.length===1?'':'s' }}</span><span><b>{{ baselineMeanGap }}</b> average points from General self</span><span v-if="widestContextRange"><b>{{ widestContextRange.range }}</b> widest range · {{ widestContextRange.stat.label }}</span></div></div>
          <div class="baseline-weights"><span>How representative is each context of ordinary life?</span><label v-for="context in measuredContexts" :key="context.id"><b>{{ context.label }}</b><select :value="contextWeights[context.id] || 1" @change="setContextWeight(context.id,$event.target.value)"><option :value="1">Occasional</option><option :value="2">Sometimes</option><option :value="3">Often</option><option :value="4">Most days</option></select></label><small>Weights change the baseline, never the original context scores. With one measured context, the baseline equals that context.</small></div>
        </div>
        <div class="context-picker" role="tablist" aria-label="Select context">
          <button v-for="context in availableContexts.filter(c=>c.id!=='self')" :key="context.id" :class="{active:compareContext===context.id}" @click="compareContext=context.id"><span>{{ context.icon }}</span><b>{{ context.label }}</b><small>{{ isContextComplete(context.id) ? '✓ Measured' : contextScores[context.id] ? 'Update needed' : 'Not measured yet' }}</small></button>
        </div>
        <div v-if="!contextMeasured" class="measure-context-callout"><div><span class="section-kicker">Illustrative estimate</span><h2>{{ compared.label }} has not been questioned yet.</h2><p>The preview currently uses a clearly marked example offset. Complete twelve tailored scenarios to replace it with this profile’s answers.</p></div><button class="primary" @click="startContextAssessment(compareContext)">Measure {{ compared.label.toLowerCase() }} →</button></div>
        <div v-else class="measured-context-bar"><span>✓ Based on 12 context-specific scenarios</span><button @click="startContextAssessment(compareContext)">Retake this context</button></div>
        <div class="context-radar-panel">
          <div><span class="section-kicker">Contrasting shapes</span><h2>General self and {{ compared.label.toLowerCase() }}</h2><p>The outline makes stable areas and context-dependent expression visible at once.</p><div class="radar-legend"><span><i class="base"></i>General self</span><span v-if="measuredContexts.length"><i class="baseline"></i>Across-context</span><span><i></i>{{ compared.label }}</span></div></div>
          <div class="radar-wrap"><svg viewBox="0 0 320 320" role="img" :aria-label="`General profile contrasted with ${compared.label}`"><polygon v-for="level in [.25,.5,.75,1]" :key="level" :points="radarPolygon('self', level)" class="radar-gridline"/><line v-for="(_, index) in radarStats" :key="index" x1="160" y1="160" :x2="polarPoint(index, radarStats.length, 123).x" :y2="polarPoint(index, radarStats.length, 123).y" class="radar-axis"/><polygon :points="radarPolygon('self')" class="radar-shape radar-base"/><polygon v-if="measuredContexts.length" :points="baselineRadarPolygon()" class="radar-shape radar-baseline"/><polygon :points="radarPolygon(compareContext)" class="radar-shape radar-current"/><text v-for="(stat,index) in radarStats" :key="stat.id" :x="polarPoint(index, radarStats.length, 145).x" :y="polarPoint(index, radarStats.length, 145).y" :text-anchor="polarPoint(index, radarStats.length, 145).x < 145 ? 'end' : polarPoint(index, radarStats.length, 145).x > 175 ? 'start' : 'middle'" dominant-baseline="middle" class="radar-label">{{ stat.label }}</text></svg></div>
        </div>
        <div class="world-comparison">
          <div class="comparison-head"><div><span>Comparing</span><h2>General self <i>with</i> {{ compared.label }}</h2></div><div class="legend"><span><i class="general"></i>General</span><span><i class="contextual"></i>{{ compared.label }}</span></div></div>
          <div class="comparison-list">
            <div v-for="stat in stats.filter(s => s.group !== 'fit').slice(0,18)" :key="stat.id" class="comparison-item">
              <div class="comparison-name"><b>{{ stat.label }}</b><small>{{ stat.technical }}</small></div>
              <div class="dual-track"><i class="general" :style="{width:scores[stat.id]+'%'}"></i><i class="contextual" :style="{width:contextualScore(stat.id, compareContext)+'%'}"></i></div>
              <div class="comparison-values"><span>{{ scores[stat.id] }}</span><b :class="{up:contextualScore(stat.id,compareContext)>scores[stat.id],down:contextualScore(stat.id,compareContext)<scores[stat.id]}">{{ contextualScore(stat.id, compareContext) }} <small>{{ contextualScore(stat.id,compareContext)-scores[stat.id] > 0 ? '+' : '' }}{{ contextualScore(stat.id,compareContext)-scores[stat.id] }}</small></b></div>
            </div>
          </div>
        </div>
        <div class="context-findings">
          <article><span class="section-kicker">Most visible differences</span><h2>What changes here</h2><div v-if="obviousDifferences.length" class="finding-list"><p v-for="item in obviousDifferences" :key="item.stat.id"><b>{{ item.stat.label }} <i>{{ item.delta > 0 ? '+' : '' }}{{ item.delta }}</i></b><span>{{ differenceMeaning(item) }}</span></p></div><p v-else class="quiet-finding">No difference crosses the current 14-point highlight threshold. That itself suggests fairly stable expression across these measured dimensions.</p></article>
          <article><span class="section-kicker">Closest matches</span><h2>What stays similar</h2><div class="similarity-list"><p v-for="item in clearSimilarities" :key="item.stat.id"><b>{{ item.stat.label }}</b><span>{{ Math.abs(item.delta) }} point{{ Math.abs(item.delta)===1?'':'s' }} apart</span></p></div><small>Similarity means the two estimates are within five points. It does not imply the experience or energy cost is identical.</small></article>
        </div>
        <div class="context-actions"><button class="primary" @click="openResearchCheckin">Add a one-minute check-in</button><p>Repeated check-ins can later estimate within-person variability with less reliance on broad retrospective memory.</p></div>

        <div class="followup-section"><div class="followup-heading"><span class="section-kicker">Future optional modules</span><h2>Areas worth exploring—not conclusions.</h2><p>These indicators only decide which follow-up questionnaires might be relevant. They must never be presented as diagnoses, intelligence estimates or clinical probabilities.</p></div><div class="indicator-grid"><article v-for="indicator in followUpIndicators" :key="indicator.id" :class="{active:hasGeneralEvidence && indicator.active}"><span>{{ hasGeneralEvidence && indicator.active ? 'Exploratory prompt' : 'Available later' }}</span><h3>{{ indicator.title }}</h3><b>{{ indicator.signal }}</b><p>{{ indicator.detail }}</p><button disabled>Follow-up questionnaire · planned</button></article></div></div>
      </section>

      <section v-else-if="screen === 'rhythms'" class="rhythms-view">
        <div class="page-intro"><p class="eyebrow">Optional wearable layer</p><h1>Notice your<br><em>living rhythms.</em></h1><p>Explore the future local wearable import flow. This version only previews file metadata; no wearable observations are created.</p></div>
        <div v-if="!wearable.loaded" class="import-panel">
          <div class="import-art"><span class="watch-ring"></span><span class="pulse-line">⌁</span></div>
          <div class="import-copy"><span class="section-kicker">Private local import</span><h2>Your data stays with you.</h2><p>This prototype previews the privacy and data flow. It does not upload the selected file or send it to a server.</p>
            <label class="primary file-button">Choose Garmin or CSV file<input type="file" accept=".fit,.csv,.json,.zip" @change="importWearable"></label>
            <small>File selection preview only: FIT, CSV, JSON and ZIP · no contents read</small>
          </div>
        </div>
        <template v-else>
          <div class="file-summary"><div><span class="file-icon">⌁</span><div><b>{{ wearable.name }}</b><small>{{ Math.max(1,Math.round(wearable.size/1024)) }} KB · Modified {{ wearable.updated }}</small></div></div><span class="local-badge">✓ Local only</span></div>
          <div class="research-alternative"><h2>File metadata only</h2><p>No file contents have been read or parsed. No sleep, movement, heart rate or location information has been detected or imported. A format-specific parser is required before this file can contribute observations.</p><button class="secondary" @click="wearable.loaded=false">Clear selection</button></div>
        </template>
        <div class="wearable-instructions">
          <div class="wearable-help-heading"><span class="section-kicker">How to get your data</span><h2>Start with an export you can inspect.</h2><p>Choose the smallest export that answers your question. Files stay on this device in the current prototype; exact location and raw GPS are excluded from the reduced profile export.</p></div>
          <div class="wearable-help-grid">
            <article><span>Garmin · recommended</span><h3>Wellness data</h3><ol><li>Open Garmin Connect in a web browser.</li><li>Open your profile, then Account Settings and Account Information.</li><li>Choose a date under Export Wellness Data.</li><li>Download the ZIP containing sleep, stress, HRV, steps and related FIT files.</li></ol><a href="https://support.garmin.com/en-US/?faq=W1TvTPW8JZ6LfJSfK512Q8" target="_blank" rel="noreferrer">Official Garmin export guide ↗</a></article>
            <article><span>Garmin · longer history</span><h3>Full account archive</h3><ol><li>Open Garmin Account Data Management.</li><li>Choose Export Your Data, then Request Data Export.</li><li>Garmin emails a download link when the archive is ready.</li><li>Select only relevant wellness files before local import.</li></ol><a href="https://support.garmin.com/en-US/?faq=W1TvTPW8JZ6LfJSfK512Q8" target="_blank" rel="noreferrer">Official Garmin instructions ↗</a></article>
            <article><span>Other ecosystems</span><h3>Apple Health or Google Fit</h3><p>Apple Health can export its full local health archive from the Health app’s profile menu. Google Fit data can be requested through Google Takeout. These formats need dedicated parsers before the prototype can analyse them.</p><div><a href="https://support.apple.com/en-us/108779" target="_blank" rel="noreferrer">Apple Health instructions ↗</a><a href="https://support.google.com/fit/answer/3024190?hl=en" target="_blank" rel="noreferrer">Google Fit export ↗</a></div></article>
          </div>
          <p class="wearable-api-note"><b>For a future automatic connection:</b> Garmin’s Health API provides all-day summaries such as sleep, heart rate, steps and stress, but it is a developer integration—not the anonymous local-file route used here. <a href="https://developer.garmin.com/gc-developer-program/health-api/" target="_blank" rel="noreferrer">Garmin Health API ↗</a></p>
        </div>
        <div class="wearable-principles"><article><b>Compare with yourself</b><p>Personal baselines are usually more useful than population rankings for physiological signals.</p></article><article><b>Trends over moments</b><p>Repeated patterns matter more than a single night or a single vendor score.</p></article><article><b>Observation, not diagnosis</b><p>Consumer wearable data cannot determine mood, personality or medical conditions.</p></article></div>
      </section>

      <section v-else-if="screen === 'about'" class="about-view">
        <div class="about-hero">
          <p class="eyebrow">The general idea</p>
          <h1>A map,<br><em>not a label.</em></h1>
          <p>Most personality tools ask what kind of person you are. Neuroprofile asks how you tend to think, learn, act and communicate; what gives you energy; and which environments help different parts of you become available.</p>
          <button class="primary large" @click="startJourney">Start guided mapping <span>→</span></button>
        </div>

        <div class="about-thesis">
          <span class="section-kicker">Why this exists</span>
          <div>
            <h2>More detail than a type.<br>More context than a score.</h2>
            <p>Two people can receive the same personality label while differing substantially in focus, communication, sensory sensitivity, preferred group size and recovery needs. Compressing those differences into a category loses useful information.</p>
            <p>Neuroprofile keeps dimensions continuous. A high or low score is not automatically better: it describes a tendency, preference or capability that may be helpful in some circumstances and costly in others.</p>
          </div>
        </div>

        <div class="idea-grid">
          <article><span>01</span><h3>You are not exactly the same everywhere</h3><p>Different parts of you may appear at work, with unfamiliar people, with a best friend, in a relationship, under time pressure or on holiday. This variation is meaningful information, not inconsistency.</p></article>
          <article><span>02</span><h3>Capability is not the same as preference</h3><p>You may be highly capable of leading, socialising or adapting while preferring less of it—or while paying a substantial energy cost afterward.</p></article>
          <article><span>03</span><h3>Current state is not a permanent trait</h3><p>Low Energy, poor sleep or overload can temporarily affect Focus, Starting and Social Capacity. The profile keeps temporary state separate from longer-term tendencies.</p></article>
          <article><span>04</span><h3>Observations support, but do not overrule</h3><p>Optional wearable data can reveal patterns in sleep, movement and physiological activation. It remains separate from your own experience and cannot determine personality, mood or meaning.</p></article>
        </div>

        <div class="four-lenses">
          <div><span class="section-kicker">A more precise context model</span><h2>What you show is only one part of the story.</h2></div>
          <div class="lens-list">
            <article><b>Expression</b><p>What you actually show in a situation.</p></article>
            <article><b>Capacity</b><p>What you can do when it is needed.</p></article>
            <article><b>Preference</b><p>What you would naturally choose.</p></article>
            <article><b>Cost</b><p>How much energy or recovery it requires.</p></article>
          </div>
        </div>

        <div class="uses-section">
          <div class="uses-heading"><span class="section-kicker">What can you do with your results?</span><h2>A map becomes useful when it changes the questions you can ask.</h2><p>The results are designed to support reflection, communication and small experiments—not to deliver a final verdict about who you are.</p></div>
          <div class="uses-list">
            <article><span>01</span><div><h3>Build a personal operating manual</h3><p>Describe the conditions under which you think clearly, communicate effectively, sustain energy and recover.</p></div></article>
            <article><span>02</span><div><h3>Design a better working environment</h3><p>Explore protected focus time, meeting patterns, written instructions, autonomy, structure and recovery without treating a job as inherently suitable or unsuitable.</p></div></article>
            <article><span>03</span><div><h3>Communicate more precisely</h3><p>Replace broad labels with practical descriptions of how you process information, interact and regain energy.</p></div></article>
            <article><span>04</span><div><h3>Understand relationship dynamics</h3><p>Notice how Directness, Sociability, expression and recovery change with familiarity, trust, group size and role.</p></div></article>
            <article><span>05</span><div><h3>Improve learning experiments</h3><p>Compare immersion and variety, external notes and mental memory, overview-first and detail-first approaches, or different distraction levels.</p></div></article>
            <article><span>06</span><div><h3>Recognise hidden energy costs</h3><p>See where visible competence may conceal substantial preparation, filtering, adaptation or recovery.</p></div></article>
            <article><span>07</span><div><h3>Identify supportive environments</h3><p>Examine noise, predictability, interruption, social density, autonomy, urgency and access to quiet recovery.</p></div></article>
            <article><span>08</span><div><h3>Choose skills to develop</h3><p>Select a personally meaningful skill such as Starting, Planning, Expressing, Boundaries or Interruption Recovery—without calling the current level a defect.</p></div></article>
            <article><span>09</span><div><h3>Run small personal experiments</h3><p>Turn observations into short, reversible trials with outcomes you can track. The result remains a hypothesis, not proof of cause.</p></div></article>
            <article><span>10</span><div><h3>Track change over time</h3><p>Distinguish relatively stable patterns from changes associated with sleep, workload, health, relationships, practice or life transitions.</p></div></article>
            <article><span>11</span><div><h3>Prepare for a professional conversation</h3><p>Organise contexts, strategies, energy patterns and questions before speaking with a clinician, therapist, coach or occupational specialist.</p></div></article>
            <article><span>12</span><div><h3>Communicate accommodation needs</h3><p>Share practical needs—such as written instructions or uninterrupted work—without disclosing an entire personal profile.</p></div></article>
            <article><span>13</span><div><h3>Use your result in other tools</h3><p>Export selected, structured JSON for personal applications, alternative visualisations or consented research. Your data stays with you until you choose to share it.</p></div></article>
          </div>
        </div>

        <div class="not-for-section">
          <div><span class="section-kicker">Important boundaries</span><h2>What should the results not be used for?</h2></div>
          <div class="not-for-grid">
            <p>Not to diagnose or exclude a condition</p><p>Not to determine worth or intelligence</p><p>Not to prescribe treatment</p><p>Not for employee selection</p><p>Not to predict relationships or happiness with certainty</p><p>Not to override your own experience</p>
          </div>
        </div>

        <div class="ownership-block">
          <span class="ownership-mark">◎</span>
          <div><span class="section-kicker">Your profile belongs to you</span><h2>Your data stays with you.</h2><p>No account is required. Assessment and scoring happen in your browser, saving is optional, and exporting is an explicit action under your control. An exported profile can become identifiable when shared, so you can inspect and reduce it first.</p></div>
        </div>

        <div class="about-ending">
          <p>No questionnaire can capture an entire person. Self-perception is imperfect, contexts change, skills develop and wearables make mistakes.</p>
          <h2>Your profile is not your identity.<br><em>It is a tool for exploring how you work.</em></h2>
          <button class="primary large" @click="startJourney">Start guided mapping <span>→</span></button>
        </div>
      </section>

      <section v-else-if="screen === 'method'" class="method-view">
        <div class="page-intro"><p class="eyebrow">Transparent by design</p><h1>Serious method.<br><em>Common language.</em></h1><p>The playful character sheet is only the surface. Underneath, every stat has a stable construct, evidence source, context and limitation.</p></div>
        <div class="method-stack">
          <article><span>01</span><div><h2>Exploratory ordered responses</h2><p>No fixed personality types. The original codes are ordered response labels, not established interval measurements. New instruments retain verbal categories and keep missing answers separate.</p></div><code>trait.value: 0…100</code></article>
          <article><span>02</span><div><h2>Separate kinds of evidence</h2><p>Self-report, context reports, optional tasks and wearable observations remain visible as distinct sources. Agreement adds confidence; disagreement adds information.</p></div><code>evidence: self_report</code></article>
          <article><span>03</span><div><h2>Context before conclusions</h2><p>Expression, capacity, preference and cost are measured separately. A socially capable person may still prefer less interaction or need more recovery afterward.</p></div><code>context.cost: 0…100</code></article>
          <article><span>04</span><div><h2>Understanding before change</h2><p>Voluntary naturalistic observation plans investigate questions the person chooses. No behavior change or intervention is required, and no causal or clinical claim is made.</p></div><code>causalClaim: false</code></article>
          <article><span>05</span><div><h2>Measured contexts, not assumed personalities</h2><p>Broad life-context answers tailor the scenarios. Each context keeps its own responses and evidence status; a highlighted difference is an observation to investigate, not an explanation of cause.</p></div><code>context.measured: true</code></article>
        </div>
        <div class="research-note"><span class="section-kicker">Research direction</span><h2>Why repeat measurement by context?</h2><p>Personality science supports both relative stability and meaningful within-person variability. Repeated real-world sampling can reduce some limitations of broad retrospective reports, although it introduces its own burden and response biases. The next methodological step should therefore combine tailored retrospective scenarios with short repeated check-ins, then validate the resulting scales independently.</p><div><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5596082/" target="_blank" rel="noreferrer">Dynamic personality science ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10779927/" target="_blank" rel="noreferrer">Ecological momentary assessment ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12044207/" target="_blank" rel="noreferrer">Variability and response bias ↗</a></div></div>
        <div class="privacy-block"><div><span class="privacy-orbit">◎</span></div><div><span class="section-kicker">Your data belongs to you</span><h2>No account. No analytics. No hidden profile.</h2><p>Assessment and scoring run in the browser. Saving is device-local. Export is explicit and inspectable. Exact timestamps, locations and raw wearable streams stay out of the privacy-reduced export.</p><div class="privacy-actions"><button class="primary" @click="exportProfile">Export private JSON</button><button class="danger-link" @click="resetLocal">Erase local data</button></div></div></div>
        <p class="prototype-warning"><b>Prototype status:</b> The interaction model and scoring architecture are functional, but the current questions and scores are illustrative. Public use requires psychometric validation, licensing review, accessibility testing and independent expert review.</p>
      </section>
    </main>

    <footer v-if="screen !== 'assessment'">
      <button class="brand" @click="go('home')"><span class="brand-mark"><i></i><i></i><i></i><i></i></span><span>neuroprofile</span></button>
      <p>A private map of how you think, work, connect and recharge.</p>
      <div><button @click="go('about')">What it’s for</button><button @click="go('method')">Methodology</button><button @click="go('method')">Privacy</button><button @click="exportProfile">Export</button></div>
      <small>Exploratory, not diagnostic · Personal understanding workspace</small>
    </footer>

    <div v-if="detailStat" class="modal-backdrop" @click.self="detailStat=null">
      <section class="stat-modal" role="dialog" aria-modal="true" :aria-label="`${detailStat.label} details`">
        <button class="close" @click="detailStat=null" aria-label="Close">×</button>
        <span class="modal-kicker">{{ detailStat.group === 'fit' ? 'Preference' : 'Trait' }} · {{ detailStat.technical }}</span>
        <h2>{{ detailStat.label }} <b>{{ scores[detailStat.id] }}</b></h2><p class="modal-lede">{{ detailStat.description }}</p>
        <div class="modal-scale"><span>{{ detailStat.low }}</span><i><b :style="{width:scores[detailStat.id]+'%',background:groups.find(g=>g.id===detailStat.group)?.color}"></b></i><span>{{ detailStat.high }}</span></div>
        <div class="modal-grid"><article><b>Possible advantage</b><p>{{ scores[detailStat.id] > 65 ? `Your ${detailStat.label.toLowerCase()} is likely to become a noticeable part of how you approach the right tasks.` : `You may use ${detailStat.label.toLowerCase()} selectively rather than by default.` }}</p></article><article><b>Context question</b><p>Where does this quality become easier, more useful or more costly to express?</p></article></div>
        <small>This is a self-report estimate, not a percentile or demonstrated ability.</small>
      </section>
    </div>

    <div v-if="createProfileOpen" class="modal-backdrop" @click.self="createProfileOpen=false">
      <section class="profile-modal" role="dialog" aria-modal="true" aria-label="Add profile">
        <button class="close" @click="createProfileOpen=false">×</button><span class="modal-kicker">A separate local map</span><h2>Add a profile</h2>
        <p>Use any name you recognise. The suggestion is random, memorable and does not need to identify the person.</p>
        <label>Profile name<input v-model="newProfileName" maxlength="48" @keyup.enter="createProfile"></label>
        <button class="suggest-name" @click="regenerateProfileName">↻ Suggest another anonymous name</button>
        <div class="modal-actions"><button class="secondary" @click="createProfileOpen=false">Cancel</button><button class="primary" @click="createProfile">Create & start map</button></div>
        <small>Stored only in this browser unless you explicitly export it.</small>
      </section>
    </div>

    <div v-if="manageProfileOpen" class="modal-backdrop" @click.self="manageProfileOpen=false">
      <section class="profile-modal" role="dialog" aria-modal="true" aria-label="Manage current profile">
        <button class="close" @click="manageProfileOpen=false">×</button><span class="modal-kicker">Current profile</span><h2>Manage {{ activeProfile?.name }}</h2>
        <label>Profile name<input v-model="editProfileName" maxlength="48" @keyup.enter="renameActiveProfile(editProfileName)"></label>
        <div class="modal-actions"><button class="danger-link" :disabled="profiles.length <= 1" @click="deleteActiveProfile">Delete profile</button><button class="primary" @click="renameActiveProfile(editProfileName)">Save name</button></div>
        <small v-if="profiles.length <= 1">Keep at least one local profile. You can erase all local data from Methodology.</small>
      </section>
    </div>

    <div v-if="savedNotice" class="toast" role="status">✓ {{ savedNotice }}</div>
  </div>
</template>
