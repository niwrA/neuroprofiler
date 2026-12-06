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
import PatternView from './components/PatternView.vue'
import EvidenceView from './components/EvidenceView.vue'
import WearablePreviewView from './components/WearablePreviewView.vue'
import AboutView from './components/AboutView.vue'
import MethodView from './components/MethodView.vue'
import ProfileMapView from './components/ProfileMapView.vue'
import ProfileComparisonView from './components/ProfileComparisonView.vue'
import ContextMapView from './components/ContextMapView.vue'
import AssessmentView from './components/AssessmentView.vue'
import ContextSetupView from './components/ContextSetupView.vue'
import {emptyConditions} from './experience/assessment-presentation.js'
import {defaultInteractionPreferences} from './application/interaction-preferences.js'
import InteractionSettings from './components/InteractionSettings.vue'
import ModalDialog from './components/ModalDialog.vue'
import {createLocalProfileRepository} from './adapters/local-profile-repository.js'
import {downloadJson} from './adapters/browser-export.js'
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
const interactionPreferences=ref(defaultInteractionPreferences())
const interactionSettingsOpen=ref(false)
const interactionError=ref('')
function saveInteraction(value){
 interactionError.value=''
 try{executeCapability('profile.save-interaction',{preferences:value,consent:true});interactionSettingsOpen.value=false}
 catch(e){interactionError.value=e.message}
}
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
  const refTargets={dynamicMoments,facetSessions,researchSessions,observationPlans,observations,contextSessions,dashboardPreferences,interactionPreferences,contextSetupCompleted}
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
const isContextComplete=id=>Boolean(legacyProjection.value.completeContexts[id])
const scoreEvidence=id=>legacyProjection.value.evidence.self[id]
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
  window.scrollTo({top:0,behavior:interactionPreferences.value.motion==='reduced'||window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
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
  interactionPreferences.value=view.interactionPreferences
  interactionSettingsOpen.value=false
  interactionError.value=''
  detailStat.value=null
  createProfileOpen.value=false
  manageProfileOpen.value=false
  contextSetupCompleted.value=view.contextSetupCompleted
  dashboardError.value=''
  resetResearchDrafts()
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
  window.scrollTo({ top: 0, behavior: interactionPreferences.value.motion==='reduced'||window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth' })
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
  <div v-else class="app-shell" :data-text-size="interactionPreferences.textSize" :data-reading-font="interactionPreferences.readingFont" :data-contrast="interactionPreferences.contrast" :data-motion="interactionPreferences.motion" :data-charts="interactionPreferences.charts">
    <header class="topbar">
      <button class="brand" @click="go('home')" aria-label="Neuroprofile home">
        <span class="brand-mark"><i></i><i></i><i></i><i></i></span>
        <span>neuroprofile</span>
      </button>
      <nav :class="{ open: mobileMenu }" aria-label="Primary navigation">
        <button v-for="item in navItems" :key="item.id" :class="{ active: item.screens.includes(screen) }" :aria-current="item.screens.includes(screen) ? 'page' : undefined" @click="go(item.id)">{{ item.label }}</button>
      </nav>
      <div class="top-actions">
        <span class="privacy-pill"><span></span> Private by design</span><button class="secondary interaction-trigger" @click="interactionSettingsOpen=true" aria-label="Interaction and accessibility settings">Aa</button>
        <button class="icon-button menu-button" @click="mobileMenu = !mobileMenu" :aria-expanded="mobileMenu" aria-label="Toggle menu">☰</button>
        <div class="profile-switcher" @keydown.esc="profileMenu=false;$event.currentTarget.querySelector('.profile-trigger')?.focus()">
          <button class="profile-trigger" @click="profileMenu = !profileMenu" :aria-expanded="profileMenu" aria-controls="profile-switch-options">
            <span>{{ activeProfile?.name?.charAt(0) || 'P' }}</span><b>{{ activeProfile?.name || 'Profile' }}</b><i>⌄</i>
          </button>
          <div v-if="profileMenu" class="profile-menu" id="profile-switch-options" role="group" aria-label="Local profile options">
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
        <PersonalDashboard v-if="dashboardData" :key="activeProfileId" :profile-name="activeProfile?.name || 'Local profile'" :data="dashboardData" :preferences="dashboardPreferences" :text-charts="interactionPreferences.charts==='text'" :contexts="availableContexts" :instrument="dashboardInstrument" :activities="dynamicActivities" :record-moment="recordDashboardMoment" :storage-error="dashboardError" @preferences="saveDashboardPreferences" @action="dashboardAction" @refresh="dashboardRefresh++" />
        <p v-else>Loading local profile…</p>
      </section>

      <AssessmentView v-else-if="['assessment','context-assessment'].includes(screen)&&assessmentSession" :key="assessmentSession.id" :session="assessmentSession" :error="assessmentError" :history-count="screen==='context-assessment'?contextHistory.length:0" @answer="answer" @previous="previousAssessmentItem" @finish="retryAssessmentFinish" @leave="go(screen==='assessment'?'home':'worlds')" @conditions="updateAssessmentConditions" />
      <ContextSetupView v-else-if="screen==='context-setup'" :key="activeProfileId" :intake="contextIntake" @save="saveContextSetup" />

      <ProfileMapView v-else-if="screen==='map'" :key="activeProfileId" :projection="legacyProjection" v-model:visual-context="visualContext" @navigate="go" @assess="beginAssessment" @export="exportProfile" @detail="openStat" />

      <PatternView v-else-if="screen==='patterns'" :key="activeProfileId" :projection="legacyProjection" :completed="activeProfile.completed" :questions="researchQuestions" :inspection="researchInspection" v-model:question-id="researchQuestionId" @navigate="go" @assess="startJourney" @assess-context="startContextAssessment" @research="openResearch" />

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
        <EvidenceView v-else :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" />
      </section>

      <FunctionalModel v-else-if="screen === 'functional-model'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @back="go('patterns')" />
      <ProfileComparisonView v-else-if="screen==='compare'" :profile-list="profileList" :comparison-profiles="comparisonProfiles" :compare-profile-ids="compareProfileIds" @toggle="toggleComparedProfile" @create="openCreateProfile" @open="openComparedProfile" />

      <ContextMapView v-else-if="screen==='worlds'" :key="activeProfileId" :projection="legacyProjection" :active-profile="{completed:activeProfile.completed}" :context-setup-completed="contextSetupCompleted" :context-weights="contextWeights" :context-scores="contextScores" v-model:compare-context="compareContext" :last-completed-context-id="lastCompletedContextId" @navigate="go" @assess="beginAssessment" @assess-context="startContextAssessment" @checkin="openResearchCheckin" @weight="setContextWeight" />

      <WearablePreviewView v-else-if="screen==='rhythms'" :key="activeProfileId" />

      <AboutView v-else-if="screen==='about'" @assess="startJourney" />

      <MethodView v-else-if="screen==='method'" @navigate="go" @export="exportProfile" @reset="resetLocal" />
    </main>

    <footer v-if="screen !== 'assessment'">
      <button class="brand" @click="go('home')"><span class="brand-mark"><i></i><i></i><i></i><i></i></span><span>neuroprofile</span></button>
      <p>A private map of how you think, work, connect and recharge.</p>
      <div><button @click="go('about')">What it’s for</button><button @click="go('method')">Methodology</button><button @click="go('method')">Privacy</button><button @click="exportProfile">Export</button></div>
      <small>Exploratory, not diagnostic · Personal understanding workspace</small>
    </footer>

    <ModalDialog v-if="detailStat" dialog-class="stat-modal" :label="`${detailStat.label} details`" @close="detailStat=null">

        <span class="modal-kicker">{{ detailStat.group === 'fit' ? 'Preference' : 'Trait' }} · {{ detailStat.technical }}</span>
        <h2>{{ detailStat.label }} <b>{{ scores[detailStat.id] }}</b></h2><p class="modal-lede">{{ detailStat.description }}</p>
        <div class="modal-scale"><span>{{ detailStat.low }}</span><i><b :style="{width:scores[detailStat.id]+'%',background:groups.find(g=>g.id===detailStat.group)?.color}"></b></i><span>{{ detailStat.high }}</span></div>
        <div class="modal-grid"><article><b>Evidence</b><p>{{ scoreEvidence(detailStat.id).measured ? 'Recorded exploratory self-report; not a demonstrated ability.' : 'Illustrative value: no matching completed measurement. Do not interpret it as a personal characteristic.' }}</p></article><article><b>Context question</b><p>Where does this quality become easier, more useful or more costly to express?</p></article></div>
        <small>This is a self-report estimate, not a percentile or demonstrated ability.</small>
    </ModalDialog>

    <ModalDialog v-if="createProfileOpen" dialog-class="profile-modal" label="Add profile" @close="createProfileOpen=false">
<span class="modal-kicker">A separate local map</span><h2>Add a profile</h2>
        <p>Use any name you recognise. The suggestion is random, memorable and does not need to identify the person.</p>
        <label>Profile name<input v-model="newProfileName" maxlength="48" @keyup.enter="createProfile"></label>
        <button class="suggest-name" @click="regenerateProfileName">↻ Suggest another anonymous name</button>
        <div class="modal-actions"><button class="secondary" @click="createProfileOpen=false">Cancel</button><button class="primary" @click="createProfile">Create & start map</button></div>
        <small>Stored only in this browser unless you explicitly export it.</small>
    </ModalDialog>

    <ModalDialog v-if="manageProfileOpen" dialog-class="profile-modal" label="Manage current profile" @close="manageProfileOpen=false">
<span class="modal-kicker">Current profile</span><h2>Manage {{ activeProfile?.name }}</h2>
        <label>Profile name<input v-model="editProfileName" maxlength="48" @keyup.enter="renameActiveProfile(editProfileName)"></label>
        <div class="modal-actions"><button class="danger-link" :disabled="profileList.length <= 1" @click="deleteActiveProfile">Delete profile</button><button class="primary" @click="renameActiveProfile(editProfileName)">Save name</button></div>
        <small v-if="profileList.length <= 1">Keep at least one local profile. You can erase all local data from Methodology.</small>
    </ModalDialog>

    <InteractionSettings v-if="interactionSettingsOpen" :preferences="interactionPreferences" :error="interactionError" @save="saveInteraction" @close="interactionSettingsOpen=false" />
    <div v-if="savedNotice" class="toast" role="status">✓ {{ savedNotice }}</div>
  </div>
</template>
