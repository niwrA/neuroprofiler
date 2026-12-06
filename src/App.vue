<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ACTIVITY_OPTIONS } from './domain/individual-dynamics.js' // INDIVIDUAL_DYNAMICS_V9
import FunctionalModel from './components/FunctionalModel.vue' // INDIVIDUAL_FUNCTIONAL_MODEL_V10
import ObservationDesign from './components/ObservationDesign.vue'
import PersonalDashboard from './components/PersonalDashboard.vue'
import MomentObservation from './components/MomentObservation.vue'
import FacetObservation from './components/FacetObservation.vue'
import FocusedObservation from './components/FocusedObservation.vue'
import { createWorkspaceCapabilities, readDashboard } from './application/workspace-capabilities.js'
import { defaultDashboardPreferences } from './experience/dashboard-composition.js'
import { contextIntakeFields, contextQuestionStats, contexts, defaults, groups, questions, stats } from './data'
import ProfileMapView from './components/ProfileMapView.vue'
import ProfileComparisonView from './components/ProfileComparisonView.vue'
import ContextMapView from './components/ContextMapView.vue'
import AssessmentView from './components/AssessmentView.vue'
import ContextSetupView from './components/ContextSetupView.vue'
import {emptyConditions} from './experience/assessment-presentation.js'
import {createLocalProfileRepository} from './adapters/local-profile-repository.js'
import {downloadJson,describeSelectedFile} from './adapters/browser-export.js'
import {DEFAULT_CONTEXT_INTAKE,availableContextsFor,initializeProfiles,hydrateProfileView} from './application/profile-lifecycle.js'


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
const assessmentSession=ref(null)
const assessmentAnswers=reactive({})
const assessmentError=ref('')
const contextIntake=reactive({...DEFAULT_CONTEXT_INTAKE})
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
    if(keys.includes(key)&&profile[key]!==undefined&&(!Array.isArray(profile[key])||profile[key].length!==refTargets[key].value.length))throw Error('This collection contains excluded or duplicate records. Export the raw records before resolving the storage issue; no records were overwritten.')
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
const dynamicActivities=ACTIVITY_OPTIONS
const contextStateDraft = reactive(emptyConditions())
const researchQuestions=computed(()=>executeCapability('research.catalog').questions)
const researchQuestionId=ref('interruption')
const focusedInitialContext=ref('self')
const researchInspection=computed(()=>executeCapability('research.inspect',{questionId:researchQuestionId.value}))
const validationDataQuality = computed(() => executeCapability('evidence.audit'))
const evidenceCatalog=computed(()=>executeCapability('evidence.catalog'))
const validationEvidence=computed(()=>evidenceCatalog.value.validationEvidence)
const validationConstructs=computed(()=>evidenceCatalog.value.validationConstructs)
const researchProtocolStudies=computed(()=>evidenceCatalog.value.researchProtocolStudies)
const researchItemAudit=computed(()=>evidenceCatalog.value.researchItemAudit)
const itemReviews=computed(()=>evidenceCatalog.value.itemReviews)
const itemReviewMethod=computed(()=>evidenceCatalog.value.itemReviewMethod)
const itemReviewSummary=computed(()=>evidenceCatalog.value.itemReviewSummary)
const itemArchiveComparison=computed(()=>evidenceCatalog.value.itemArchiveComparison)
const selectedReviewId = ref('focus')
const selectedItemReview = computed(() => itemReviews.value.find(item => item.constructId === selectedReviewId.value) || itemReviews.value[0])
function exportItemReview() {
  downloadResearchJson(executeCapability('export.definition',{definitionId:'itemReview'}), 'neuroprofiler-item-content-review-v7-DRAFT.json')
}
const contextHistory = computed(() => executeCapability('assessment.history',{contextId:contextAssessmentId.value}))
function resetResearchDrafts() {
  assessmentSession.value=null
  assessmentError.value=''
  Object.assign(contextStateDraft, emptyConditions())
  focusedInitialContext.value='self'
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
function openResearchCheckin(contextId=selectedContext.value){
 focusedInitialContext.value=availableContexts.value.some(c=>c.id===contextId)?contextId:'self'
 openObservation('linked')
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
const contextSetupCompleted = ref(false)
const lastCompletedContextId = ref('')
const scores = reactive({ ...defaults })
const selectedContext = ref('self')
const compareContext = ref('work')
const visualContext = ref('self')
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

const activeProfile = computed(() => profiles.value.find(profile => profile.id === activeProfileId.value))
const profileList=computed(()=>activeProfile.value?executeCapability('profiles.list').profiles:[])
const comparisonProfiles=computed(()=>activeProfile.value?executeCapability('profiles.comparison').profiles:[])

const legacyProjection=computed(()=>executeCapability('profile.projection',{compareContext:compareContext.value,visualContext:visualContext.value}))
const contextualScore=(id,contextId)=>legacyProjection.value.values[contextId]?.[id]
const scoreEvidence=(id,contextId='self')=>legacyProjection.value.evidence[contextId]?.[id]||{value:null,origin:'missing',measured:false}
const isContextComplete=id=>Boolean(legacyProjection.value.completeContexts[id])
const acrossContextScore=id=>legacyProjection.value.baselines[id]??null
const resultScore=id=>legacyProjection.value.resultScores[id]??null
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
const visibleInterpretationPatterns = computed(() => interpretationPatterns.value.filter(pattern => {
  if (interpretationFilter.value === 'all') return true
  if (interpretationFilter.value === 'context') return pattern.evidence.confidence === 'context' || pattern.extremes
  if (interpretationFilter.value === 'strength') return true
  if (interpretationFilter.value === 'challenge') return true
  return true
}))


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


function discardAssessment(){
 if(assessmentSession.value){
  executeCapability('assessment.cancel',{sessionId:assessmentSession.value.id,confirmed:true})
  assessmentSession.value=null
 }
}
function startAssessmentSession(contextId){
 assessmentError.value=''
 try{
  discardAssessment()
  assessmentSession.value=executeCapability('assessment.start',{contextId})
  contextAssessmentId.value=contextId
  Object.assign(contextStateDraft,emptyConditions())
  screen.value=contextId==='self'?'assessment':'context-assessment'
  window.scrollTo({top:0,behavior:'smooth'})
 }catch(e){profileError.value=e.message}
}
function startContextAssessment(contextId){
 if(!contextSetupCompleted.value){go('context-setup');return}
 startAssessmentSession(contextId)
}
function previousAssessmentItem(){
 assessmentError.value=''
 try{assessmentSession.value=executeCapability('assessment.previous',{sessionId:assessmentSession.value.id})}
 catch(e){assessmentError.value=e.message}
}
function answer(value){
 assessmentError.value=''
 try{
  const session=assessmentSession.value
  assessmentSession.value=executeCapability('assessment.answer',{sessionId:session.id,itemId:session.item.id,value})
  if(assessmentSession.value.status==='ready')finishAssessment()
 }catch(e){assessmentError.value=e.message}
}
function finishAssessment(){
 const session=assessmentSession.value,contextId=session.contextId
 if(!confirm('Save the completed questionnaire in this local profile?'))return
 executeCapability('assessment.finish',{sessionId:session.id,...(contextId==='self'?{}:{conditions:splitConditions(contextStateDraft)}),consent:true})
 assessmentSession.value=null
 if(contextId==='self'){
  const upcoming=contextSetupCompleted.value?nextContext.value:null
  savedNotice.value=upcoming?'General map complete · '+upcoming.label+' is next':'Your map has been updated'
  screen.value=upcoming?'worlds':'map'
 }else{
  lastCompletedContextId.value=contextId
  compareContext.value=contextId
  const remaining=availableContexts.value.find(c=>c.id!=='self'&&!isContextComplete(c.id))
  savedNotice.value=remaining?contexts.find(c=>c.id===contextId)?.label+' complete · '+remaining.label+' is next':'All available contexts are complete'
  screen.value='worlds'
 }
}
function retryAssessmentFinish(){
 assessmentError.value=''
 try{finishAssessment()}catch(e){assessmentError.value=e.message}
}

function updateAssessmentConditions(value){Object.assign(contextStateDraft,value)}
function saveContextSetup(intake){
  profileError.value=''
  try{
    executeCapability('profile.save-context-setup',{intake,consent:true})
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
  for(const [obj,value] of [[scores,view.scores],[assessmentAnswers,view.answers],[contextIntake,view.contextIntake],[contextAnswers,view.contextAnswers],[contextScores,view.contextScores],[contextWeights,view.contextWeights]])replaceObject(obj,value)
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
function openComparedProfile(id){if(switchProfile(id))go('map')}
function switchProfile(id){
  if(id===activeProfileId.value){profileMenu.value=false;return true}
  if(profileOperation('profiles.switch',{id})){
    profileMenu.value=false
    savedNotice.value='Switched to '+activeProfile.value.name
    return true
  }
  return false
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
  if(['assessment','context-assessment'].includes(screen.value)&&id!==screen.value)discardAssessment()
  assessmentError.value=''
  screen.value = id
  mobileMenu.value = false
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function beginAssessment(){startAssessmentSession('self')}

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


</script>

<template>
  <div v-if="startupError" class="workspace-view" role="alert"><h1>Local workspace unavailable</h1><p>{{ startupError }}</p><p>Keep this browser’s site data intact if you need to recover it.</p></div>
  <div v-else-if="!activeProfile" class="workspace-view" role="status">Opening local workspace…</div>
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
            <button v-for="profile in profileList" :key="profile.id" :class="{ active: profile.id === activeProfileId }" @click="switchProfile(profile.id)">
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

      <AssessmentView v-else-if="['assessment','context-assessment'].includes(screen)&&assessmentSession" :key="assessmentSession.id" :session="assessmentSession" :error="assessmentError" :history-count="screen==='context-assessment'?contextHistory.length:0" @answer="answer" @previous="previousAssessmentItem" @finish="retryAssessmentFinish" @leave="go(screen==='assessment'?'home':'worlds')" @conditions="updateAssessmentConditions" />
      <ContextSetupView v-else-if="screen==='context-setup'" :key="activeProfileId" :intake="contextIntake" @save="saveContextSetup" />

      <ProfileMapView v-else-if="screen==='map'" :key="activeProfileId" :projection="legacyProjection" v-model:visual-context="visualContext" @navigate="go" @assess="beginAssessment" @export="exportProfile" @detail="openStat" />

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
        <MomentObservation v-if="observeMode==='moment'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :available-contexts="availableContexts" :instrument="dashboardInstrument" :activities="dynamicActivities" @notice="savedNotice=$event" />
        <FacetObservation v-else-if="observeMode==='facet'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :available-contexts="availableContexts" @notice="savedNotice=$event" />
        <FocusedObservation v-else-if="observeMode==='linked'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :available-contexts="availableContexts" v-model:question-id="researchQuestionId" :initial-context="focusedInitialContext" @notice="savedNotice=$event" @export="exportResearchRecords" />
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
      <ProfileComparisonView v-else-if="screen==='compare'" :profile-list="profileList" :comparison-profiles="comparisonProfiles" :compare-profile-ids="compareProfileIds" @toggle="toggleComparedProfile" @create="openCreateProfile" @open="openComparedProfile" />

      <ContextMapView v-else-if="screen==='worlds'" :key="activeProfileId" :projection="legacyProjection" :active-profile="{completed:activeProfile.completed}" :context-setup-completed="contextSetupCompleted" :context-weights="contextWeights" :context-scores="contextScores" v-model:compare-context="compareContext" :last-completed-context-id="lastCompletedContextId" @navigate="go" @assess="beginAssessment" @assess-context="startContextAssessment" @checkin="openResearchCheckin" @weight="setContextWeight" />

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
        <div class="modal-actions"><button class="danger-link" :disabled="profileList.length <= 1" @click="deleteActiveProfile">Delete profile</button><button class="primary" @click="renameActiveProfile(editProfileName)">Save name</button></div>
        <small v-if="profileList.length <= 1">Keep at least one local profile. You can erase all local data from Methodology.</small>
      </section>
    </div>

    <div v-if="savedNotice" class="toast" role="status">✓ {{ savedNotice }}</div>
  </div>
</template>
