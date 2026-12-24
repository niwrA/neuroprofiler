<script setup>
import { computed, onMounted, onBeforeUnmount, provide, reactive, ref, shallowRef, watch } from 'vue'
import {createActivityRegistry,activityNavigationMessage} from './experience/activity-navigation.js'
import {activityGuardKey} from './experience/use-activity-guard.js'
import FunctionalModel from './components/FunctionalModel.vue' // INDIVIDUAL_FUNCTIONAL_MODEL_V10
import ObservationDesign from './components/ObservationDesign.vue'
import PersonalDashboard from './components/PersonalDashboard.vue'
import ParticipantSectionNav from './components/ParticipantSectionNav.vue'
import MagnetWorkshop from './components/MagnetWorkshop.vue'
import DiscoveryHome from './components/DiscoveryHome.vue'
import MemoryGarden from './components/MemoryGarden.vue'
import Fireflies from './components/Fireflies.vue'
import ShapeLocationRecall from './components/ShapeLocationRecall.vue'
import {NAV_ITEMS as navItems,PROFILE_PAGES as profilePages,discoveryItem} from './experience/participant-navigation.js'
import MomentObservation from './components/MomentObservation.vue'
import FacetObservation from './components/FacetObservation.vue'
import FocusedObservation from './components/FocusedObservation.vue'
import { readDashboard } from './application/workspace-capabilities.js'
import { defaultDashboardPreferences } from './experience/dashboard-composition.js'
import { contexts, groups } from './data.js'
import PatternView from './components/PatternView.vue'
import FunctionalOverview from './components/FunctionalOverview.vue'
import EvidenceView from './components/EvidenceView.vue'
import WearablePreviewView from './components/WearablePreviewView.vue'
import AboutView from './components/AboutView.vue'
import MethodView from './components/MethodView.vue'
import ProfileMapView from './components/ProfileMapView.vue'
import FunctionalInquiryView from './components/FunctionalInquiryView.vue'
import PersonalExplorationView from './components/PersonalExplorationView.vue'
import PhysiologyView from './components/PhysiologyView.vue'
import EndocrineView from './components/EndocrineView.vue'
import RecallPilotView from './components/RecallPilotView.vue'
import ResponseSpeedView from './components/ResponseSpeedView.vue'
import PatternTaskView from './components/PatternTaskView.vue'
import LearningTaskView from './components/LearningTaskView.vue'
import LongitudinalView from './components/LongitudinalView.vue'
import CognitiveProcessesView from './components/CognitiveProcessesView.vue'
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
import {createLocalWorkspace} from './adapters/local-workspace.js'


const screen = ref('home')
const mobileMenu = ref(false)
const profileMenu = ref(false)
const createProfileOpen = ref(false)
const manageProfileOpen = ref(false)
const newProfileName = ref('')
const editProfileName = ref('')
const workspaceSnapshot=shallowRef(null)
let workspace=null
const startupError=ref('')
const profileError=ref('')
const workspaceRevision=computed(()=>workspaceSnapshot.value?.revision??0)
const activeProfile=computed(()=>workspaceSnapshot.value?.activeProfile??null)
const activeProfileId=computed(()=>activeProfile.value?.id??'')
const compareProfileIds=computed(()=>workspaceSnapshot.value?.compareProfileIds??[])
const contextWeights=computed(()=>workspaceSnapshot.value?.contextWeights??{})
const contextScores=computed(()=>workspaceSnapshot.value?.contextScores??{})
const contextSetupCompleted=computed(()=>Boolean(workspaceSnapshot.value?.contextSetupCompleted))
const scores=computed(()=>workspaceSnapshot.value?.scores??{})
const dashboardPreferences=computed(()=>workspaceSnapshot.value?.dashboardPreferences??defaultDashboardPreferences())
const interactionPreferences=computed(()=>workspaceSnapshot.value?.interactionPreferences??defaultInteractionPreferences())
const guidedAnchor=ref(null),guidedReturn=ref(null)
const onboardingActive=ref(false)
const assessmentSession=ref(null)
const assessmentError=ref('')
const activityRegistry=createActivityRegistry(),navigationNotice=ref('')
provide(activityGuardKey,activityRegistry)
function currentActivity(){return assessmentSession.value?{kind:'task',label:'questionnaire'}:activityRegistry.current()}
function canLeaveActivity(){const activity=currentActivity();navigationNotice.value=activityNavigationMessage(activity);return !activity}
function beforeUnload(event){if(currentActivity()){event.preventDefault();event.returnValue=''}}
onMounted(()=>window.addEventListener('beforeunload',beforeUnload))
onBeforeUnmount(()=>window.removeEventListener('beforeunload',beforeUnload))
function openInteractionSettings(){if(currentActivity()?.kind==='task'){canLeaveActivity();return}interactionSettingsOpen.value=true}
const interactionSettingsOpen=ref(false)
const interactionError=ref('')
function saveInteraction(value){
 interactionError.value=''
 try{executeCapability('profile.save-interaction',{preferences:value,consent:true});interactionSettingsOpen.value=false}
 catch(e){interactionError.value=e.message}
}
const dashboardError=ref('')
const dashboardRefresh=ref(0)
function publishWorkspace(){
 const before=workspaceSnapshot.value
 const next=workspace.snapshot()
 workspaceSnapshot.value=next
 if(!before||before.scopeRevision!==next.scopeRevision)resetWorkspacePresentation()
 if(next.warning)profileError.value=next.warning
}
function executeCapability(id,input={}){
 // Establish a reactive dependency for consumers of query results.
 const revision=workspaceRevision.value
 if(!workspace)throw Error('Local workspace unavailable')
 const result=workspace.execute(id,input)
 if(workspace.revision()!==revision)publishWorkspace()
 return result
}
const momentDefinition=computed(()=>workspaceSnapshot.value?executeCapability('observation.instrument'):null)
const dashboardInstrument=computed(()=>momentDefinition.value?.fields??[])
const todayProgrammes=computed(()=>{workspaceRevision.value;dashboardRefresh.value;return activeProfile.value&&screen.value==='home'?executeCapability('longitudinal.history').programmes:[]})
const dashboardData=computed(()=>{
 dashboardRefresh.value
 return activeProfile.value?readDashboard({execute:executeCapability}):null
})
function recordDashboardMoment(input){
  const result=executeCapability('observation.record-moment',input)
  savedNotice.value='Momentary check-in saved locally'
  return result
}
function saveDashboardPreferences(value){
  if(!activeProfile.value)throw Error('Select a local profile first')
  return executeCapability('profile.save-presentation',{preferences:value,consent:true})
}
function dashboardAction(action){
  switch(action){
    case 'observe.moment':openObservation('moment');break
    case 'observe.endocrine':openObservation('endocrine');break
    case 'observe.physiology':openObservation('physiology');break
    case 'observe.facet':openObservation('facet');break
    case 'observe.linked':openObservation('linked');break
    case 'understand.model':go('functional-overview');break
    case 'understand.patterns':go('patterns');break
    case 'research.plans':openResearch('plans');break
    case 'research.longitudinal':go('longitudinal');break
    case 'discover':go('discover');break
    case 'game.memory-garden':go('memory-garden');break
    case 'game.fireflies':go('fireflies');break
    case 'welcome.start':startWelcome();break
    case 'research.evidence':openResearch('evidence');break
    case 'profile.map':go('map');break
    case 'profile.contexts':go('worlds');break
    case 'profile.assess':go('inquiry');break
    case 'method':go('method');break
  }
}
const planError=ref('')
const observeMode=ref('moment')
const researchMode=ref('plans')
const planScope=ref(null)
function saveObservationPlan(input){
  planError.value=''
  try{
    executeCapability('research.create-plan',input)
    savedNotice.value='Observation plan saved locally'
  }catch(error){planError.value=error.message}
}
function endObservationPlan(id){
  if(!confirm('Stop this observation plan?'))return
  planError.value=''
  try{
    executeCapability('research.stop-plan',{id,confirmed:true})
    savedNotice.value='Observation plan stopped'
  }catch(error){planError.value=error.message}
}
function deleteObservationPlan(id){
  if(!confirm('Delete this observation plan? Your existing check-ins will stay in the local log.'))return
  planError.value=''
  try{executeCapability('research.delete-plan',{id,confirmed:true})}
  catch(error){planError.value=error.message}
}
function openObservation(mode='moment'){
  if(screen.value==='observe'){if(mode!==observeMode.value&&!canLeaveActivity())return false}else if(!go('observe'))return false
  observeMode.value=mode
  return true
}
function openResearch(mode='plans',scope=null){
  if(!go('research'))return false
  researchMode.value=mode
  planScope.value=mode==='plans'?scope:null
}
const dynamicActivities=computed(()=>momentDefinition.value?.activities??[])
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
  planScope.value=null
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
  profileError.value=''
  try{downloadResearchJson(executeCapability('export.raw',{confirmed:true}), 'neuroprofiler-private-research-records.json')}
  catch(e){profileError.value=e.message; savedNotice.value=''}
}
const contextAssessmentId = ref('work')
const lastCompletedContextId = ref('')
const selectedContext = ref('self')
const compareContext = ref('work')
const visualContext = ref('self')
const detailStat = ref(null)
const savedNotice = ref('')
let noticeTimer
watch(savedNotice,value=>{clearTimeout(noticeTimer);if(value)noticeTimer=setTimeout(()=>savedNotice.value='',5000)})
onBeforeUnmount(()=>clearTimeout(noticeTimer))

const activeDiscoveryItem=computed(()=>discoveryItem(screen.value))
const observePages=[{id:'moment',label:'Right now'},{id:'physiology',label:'Physical state'},{id:'endocrine',label:'Hormonal changes'},{id:'facet',label:'Recent experience'},{id:'linked',label:'Focused check-in'}]
const researchPages=[{id:'plans',label:'My plans'},{id:'evidence',label:'Research details'}]

const profileList=computed(()=>activeProfile.value?executeCapability('profiles.list').profiles:[])
const comparisonProfiles=computed(()=>activeProfile.value?executeCapability('profiles.comparison').profiles:[])

const legacyProjection=computed(()=>executeCapability('profile.projection',{compareContext:compareContext.value,visualContext:visualContext.value}))
const isContextComplete=id=>Boolean(legacyProjection.value.completeContexts[id])
const scoreEvidence=id=>legacyProjection.value.evidence.self[id]
const availableContexts=computed(()=>legacyProjection.value.availableContexts)
const nextContext=computed(()=>legacyProjection.value.nextContext)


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
    if (!profileList.value.some(profile => profile.name.toLowerCase() === name.toLowerCase())) return name
  }
  return `Private Profile ${profileList.value.length + 1}`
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
 if(!canLeaveActivity())return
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
function answer({sessionId,itemId,value}){
 assessmentError.value=''
 try{
  const session=assessmentSession.value
  if(!session||session.id!==sessionId||session.item.id!==itemId)return
  assessmentSession.value=executeCapability('assessment.answer',{sessionId,itemId,value})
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
    if(onboardingActive.value){go('inquiry');onboardingActive.value=true}else screen.value='worlds'
  }catch(e){profileError.value=e.message}
}
function setContextWeight(contextId,value){
  profileError.value=''
  try{executeCapability('profile.set-context-weight',{contextId,weight:Number(value),consent:true})}
  catch(e){profileError.value=e.message}
}

function startWelcome(){if(go(contextSetupCompleted.value?'inquiry':'context-setup'))onboardingActive.value=true}
function startJourney() {
  if (!contextSetupCompleted.value) go('context-setup')
  else if (!activeProfile.value?.completed) beginAssessment()
  else if (nextContext.value) startContextAssessment(nextContext.value.id)
  else go('map')
}

function resetWorkspacePresentation(){
 navigationNotice.value=''
 const wasOnboarding=onboardingActive.value
 onboardingActive.value=false
 if(wasOnboarding||guidedAnchor.value||guidedReturn.value){guidedAnchor.value=null;guidedReturn.value=null;screen.value='home'}
 interactionSettingsOpen.value=false
 interactionError.value=''
 detailStat.value=null
 createProfileOpen.value=false
 manageProfileOpen.value=false
 dashboardError.value=''
 resetResearchDrafts()
 selectedContext.value='self'
 visualContext.value='self'
 compareContext.value=momentDefinition.value?.contexts.find(c=>c.id!=='self')?.id||'self'
 lastCompletedContextId.value=''
 overviewSelection.value={contextId:'all',topicId:'focus'}
 if(['assessment','context-assessment','context-setup'].includes(screen.value))screen.value='home'
}
function profileOperation(id,input){
  profileError.value=''
  try{return executeCapability(id,input)}
  catch(e){profileError.value=e.message;return null}
}
function openComparedProfile(id){if(switchProfile(id))go('map')}
function switchProfile(id){
  if(id===activeProfileId.value){profileMenu.value=false;return true}
  if(!canLeaveActivity())return false
  if(profileOperation('profiles.switch',{id})){
    profileMenu.value=false
    savedNotice.value='Switched to '+activeProfile.value.name
    return true
  }
  return false
}

function openCreateProfile() {
  if(!canLeaveActivity())return
  newProfileName.value = suggestProfileName()
  createProfileOpen.value = true
  profileMenu.value = false
}

function regenerateProfileName() {
  newProfileName.value = suggestProfileName()
}

function createProfile(){
  if(!canLeaveActivity())return
  const name=newProfileName.value.trim()||suggestProfileName()
  if(profileOperation('profiles.create',{name})){
    createProfileOpen.value=false
    go('home')
  }
}
function renameActiveProfile(name){
  if(profileOperation('profiles.rename',{name})){
    manageProfileOpen.value=false
    savedNotice.value='Profile renamed'
  }
}

function openManageProfile() {
  if(!canLeaveActivity())return
  editProfileName.value = activeProfile.value?.name || ''
  manageProfileOpen.value = true
  profileMenu.value = false
}

function deleteActiveProfile(){
  if(!canLeaveActivity())return
  if(!activeProfile.value||!confirm('Delete '+activeProfile.value.name+' from this browser?'))return
  if(profileOperation('profiles.delete',{confirmed:true})){
    manageProfileOpen.value=false
    savedNotice.value='Profile deleted'
  }
}
function toggleComparedProfile(id){profileOperation('profiles.compare',{id})}

const initialFunctionalRelation=ref(''),initialFunctionalContext=ref('all')
const overviewSelection=ref({contextId:'all',topicId:'focus'})
function openFunctionalRelation(id,contextId='all'){if(!go('functional-model'))return;initialFunctionalRelation.value=id;initialFunctionalContext.value=contextId}
function go(id) {
  if(id===screen.value){mobileMenu.value=false;return true}
  if(!canLeaveActivity())return false
  onboardingActive.value=false
  guidedAnchor.value=null;guidedReturn.value=null
  planScope.value=null
  initialFunctionalRelation.value='';initialFunctionalContext.value='all'
  assessmentError.value=''
  screen.value = id
  mobileMenu.value = false
  window.scrollTo({ top: 0, behavior: interactionPreferences.value.motion==='reduced'||window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth' })
  return true
}
function leaveAssessment(){const destination=screen.value==='assessment'?'home':'worlds';try{discardAssessment();go(destination)}catch(e){assessmentError.value=e.message}}

function openGuidedAnchor(request){
 // This is transient presentation state; the capability owns current eligibility.
 try{
  const review=executeCapability('longitudinal.snapshot-guidance',{id:request.id,occurrenceId:request.occurrenceId})
  const anchor=review.anchors.find(a=>a.kind===request.kind&&a.id===request.variantId&&a.canStart)
  if(!anchor)throw Error('This anchor is no longer available for a guided start.')
  if(!go(anchor.kind==='recall'?'interactive':'response-speed'))return
  guidedAnchor.value={id:request.id,occurrenceId:request.occurrenceId,kind:anchor.kind,variantId:anchor.id,profileId:activeProfileId.value}
 }catch(e){profileError.value=e.message}
}
function returnFromGuided(recordId=null){
 const guide=guidedAnchor.value
 if(!guide||guide.profileId!==activeProfileId.value)return
 if(!go('longitudinal'))return
 guidedReturn.value={...guide,recordId:typeof recordId==='string'?recordId:null}
}
function beginAssessment(){startAssessmentSession('self')}

function resetLocal(){
 if(!canLeaveActivity())return
 if(!confirm('Erase every local profile from this browser and restore one anonymous example?'))return
 if(profileOperation('profiles.reset',{name:suggestProfileName(),confirmed:true})){
  screen.value='home'
  savedNotice.value='Local profile erased'
 }
}
function exportProfile(){
 profileError.value=''
 try{
  const payload=executeCapability('export.summary')
  downloadJson(payload,'neuroprofile-'+payload.createdDate+'.json')
  savedNotice.value='Private summary exported'
 }catch(e){profileError.value=e.message;savedNotice.value=''}
}

function openStat(stat) { detailStat.value = stat }

onMounted(()=>{
 try{
  workspace=createLocalWorkspace({repository:createLocalProfileRepository(window.localStorage),newProfileId:makeId,initialName:suggestProfileName()})
  publishWorkspace()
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
        <span class="privacy-pill"><span></span> Private by design</span><button class="secondary interaction-trigger" @click="openInteractionSettings" aria-label="Interaction and accessibility settings">Aa</button>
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
      <div v-if="navigationNotice" class="participant-navigation-notice" role="status"><p>{{navigationNotice}}</p><button class="text-button" @click="navigationNotice=''">Dismiss</button></div>
      <div v-if="profilePages.some(p=>p.id===screen)||['functional-model','patterns'].includes(screen)" class="participant-route-nav"><ParticipantSectionNav :items="profilePages" :model-value="['functional-model','patterns'].includes(screen)?'functional-overview':screen" label="Profile views" @update:model-value="go" /></div>
      <div v-if="activeDiscoveryItem&&!guidedAnchor" class="participant-return"><button class="text-button" @click="go(onboardingActive?'home':'discover')">{{onboardingActive?'← Today':'← Discover activities'}}</button><span>{{activeDiscoveryItem.label}}</span></div>
      <section v-if="screen === 'home'" class="home-view workspace-home">
        <PersonalDashboard v-if="dashboardData" :key="activeProfileId" :profile-name="activeProfile?.name || 'Local profile'" :data="dashboardData" :programmes="todayProgrammes" :context-ready="contextSetupCompleted" :execute="executeCapability" :preferences="dashboardPreferences" :text-charts="interactionPreferences.charts==='text'" :contexts="availableContexts" :instrument="dashboardInstrument" :activities="dynamicActivities" :record-moment="recordDashboardMoment" :save-preferences="saveDashboardPreferences" @action="dashboardAction" @refresh="dashboardRefresh++" />
        <p v-else>Loading local profile…</p>
      </section>

      <MagnetWorkshop v-else-if="screen==='magnet-workshop'" :key="activeProfileId" :execute="executeCapability" @done="go('discover')" />
      <DiscoveryHome v-else-if="screen==='discover'" @navigate="go" />
      <MemoryGarden v-else-if="screen==='memory-garden'" :key="activeProfileId" :execute="executeCapability" @done="go('home')" />
      <Fireflies v-else-if="screen==='fireflies'" :key="activeProfileId" :execute="executeCapability" @done="go('home')" />
      <ShapeLocationRecall v-else-if="screen==='shape-location-recall'" :key="activeProfileId" :execute="executeCapability" @done="go('discover')" />
      <AssessmentView v-else-if="['assessment','context-assessment'].includes(screen)&&assessmentSession" :key="assessmentSession.id" :session="assessmentSession" :error="assessmentError" :history-count="screen==='context-assessment'?contextHistory.length:0" @answer="answer" @previous="previousAssessmentItem" @finish="retryAssessmentFinish" @leave="leaveAssessment" @conditions="updateAssessmentConditions" />
      <ContextSetupView v-else-if="screen==='context-setup'" :key="activeProfileId" :execute="executeCapability" @save="saveContextSetup" :onboarding="onboardingActive" />

      <FunctionalInquiryView v-else-if="screen==='inquiry'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @model="go('functional-overview')" @explore="go('exploration')" :onboarding="onboardingActive" @saved="onboardingActive&&go('home')" />
      <PersonalExplorationView v-else-if="screen==='exploration'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @model="openFunctionalRelation" />
      <RecallPilotView v-else-if="screen==='interactive'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :guided="guidedAnchor" @guided-return="returnFromGuided" @cognition="go('cognition')" @response="go('response-speed')" />
      <ResponseSpeedView v-else-if="screen==='response-speed'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :guided="guidedAnchor" @guided-return="returnFromGuided" @cognition="go('cognition')" />
      <PatternTaskView v-else-if="screen==='pattern-task'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @cognition="go('cognition')" />
      <LearningTaskView v-else-if="screen==='learning-task'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @cognition="go('cognition')" />
      <ProfileMapView v-else-if="screen==='map'" :key="activeProfileId" :projection="legacyProjection" v-model:visual-context="visualContext" @navigate="go" @assess="beginAssessment" @export="exportProfile" @detail="openStat" />

      <CognitiveProcessesView v-else-if="screen==='cognition'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @navigate="go" />
      <FunctionalOverview v-else-if="screen==='functional-overview'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" v-model:selection="overviewSelection" @relation="openFunctionalRelation" @navigate="go" @action="dashboardAction" />
      <PatternView v-else-if="screen==='patterns'" :key="activeProfileId" :projection="legacyProjection" :completed="activeProfile.completed" :questions="researchQuestions" :inspection="researchInspection" v-model:question-id="researchQuestionId" @navigate="go" @assess="startJourney" @assess-context="startContextAssessment" @research="openResearch" />

      <section v-else-if="screen === 'observe'" class="workspace-view">
        <div class="page-intro"><p class="eyebrow">Observe</p><h1>How are you doing?</h1><p>Record how you feel or reflect on an experience.</p></div>
        <ParticipantSectionNav :items="[...observePages,{id:'wearables',label:'Wearable data'}]" :model-value="observeMode" label="Observation instrument" @update:model-value="id=>id==='wearables'?go('rhythms'):openObservation(id)" />
        <MomentObservation v-if="observeMode==='moment'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :available-contexts="availableContexts" :instrument="dashboardInstrument" :activities="dynamicActivities" @notice="savedNotice=$event" />
        <PhysiologyView v-else-if="observeMode==='physiology'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" />
        <EndocrineView v-else-if="observeMode==='endocrine'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" />
        <FacetObservation v-else-if="observeMode==='facet'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :available-contexts="availableContexts" @notice="savedNotice=$event" />
        <FocusedObservation v-else-if="observeMode==='linked'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :available-contexts="availableContexts" v-model:question-id="researchQuestionId" :initial-context="focusedInitialContext" @notice="savedNotice=$event" @export="exportResearchRecords" />
        <details class="participant-disclosure"><summary>Privacy and private export</summary><p>Observations stay in the active profile. Raw export includes precise times, answers and any personal notes.</p><button class="secondary" @click="exportResearchRecords">Export private observation records</button></details>
      </section>

      <LongitudinalView v-else-if="screen==='longitudinal'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :guided-return="guidedReturn" @return-consumed="guidedReturn=null" @launch-anchor="openGuidedAnchor" @navigate="go" />
      <section v-else-if="screen === 'research'" class="workspace-view">
        <div class="page-intro"><h1>Over time</h1><p>Review your observations or plan repeated activities.</p></div>
        <ParticipantSectionNav :items="[...researchPages,{id:'longitudinal',label:'Measurement programmes'},{id:'method',label:'Methods and privacy'}]" :model-value="researchMode" label="Research views" @update:model-value="id=>['longitudinal','method'].includes(id)?go(id):(researchMode=id,planScope=null)" />
        <ObservationDesign v-if="researchMode === 'plans'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :contexts="availableContexts" :initial-scope="planScope" :storage-error="planError" @save="saveObservationPlan" @stop="endObservationPlan" @delete="deleteObservationPlan" @observe="openObservation('moment')" />
        <EvidenceView v-else :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" />
      </section>

      <FunctionalModel v-else-if="screen === 'functional-model'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" :initial-relation="initialFunctionalRelation" :initial-context="initialFunctionalContext" @back="go('functional-overview')" @explore="go('exploration')" @observe="openObservation('moment')" @plans="scope=>openResearch('plans',scope)" />
      <ProfileComparisonView v-else-if="screen==='compare'" :profile-list="profileList" :comparison-profiles="comparisonProfiles" :compare-profile-ids="compareProfileIds" @toggle="toggleComparedProfile" @create="openCreateProfile" @open="openComparedProfile" />

      <ContextMapView v-else-if="screen==='worlds'" :key="activeProfileId" :projection="legacyProjection" :active-profile="{completed:activeProfile.completed}" :context-setup-completed="contextSetupCompleted" :context-weights="contextWeights" :context-scores="contextScores" v-model:compare-context="compareContext" :last-completed-context-id="lastCompletedContextId" @navigate="go" @assess="beginAssessment" @assess-context="startContextAssessment" @checkin="openResearchCheckin" @weight="setContextWeight" />

      <WearablePreviewView v-else-if="screen==='rhythms'" :key="activeProfileId" />

      <AboutView v-else-if="screen==='about'" @assess="startJourney" />

      <MethodView v-else-if="screen==='method'" :key="activeProfileId" :execute="executeCapability" :revision="workspaceRevision" @navigate="go" @export="exportProfile" @export-raw="exportResearchRecords" @reset="resetLocal" />
    </main>

    <footer v-if="screen !== 'assessment'">
      <button class="brand" @click="go('home')"><span class="brand-mark"><i></i><i></i><i></i><i></i></span><span>neuroprofile</span></button>
      <p>Explore your experiences and observations, on your own terms.</p>
      <div><button @click="go('about')">What it’s for</button><button @click="go('method')">Methodology</button><button @click="go('method')">Privacy &amp; portable profile</button><button @click="exportProfile">Download summary</button></div>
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
        <div class="modal-actions"><button class="secondary" @click="createProfileOpen=false">Cancel</button><button class="primary" @click="createProfile">Create profile</button></div>
        <small>Stored only in this browser unless you explicitly export it.</small>
    </ModalDialog>

    <ModalDialog v-if="manageProfileOpen" dialog-class="profile-modal" label="Manage current profile" @close="manageProfileOpen=false">
<span class="modal-kicker">Current profile</span><h2>Manage {{ activeProfile?.name }}</h2>
        <label>Profile name<input v-model="editProfileName" maxlength="48" @keyup.enter="renameActiveProfile(editProfileName)"></label>
        <div class="modal-actions"><button class="danger-link" :disabled="profileList.length <= 1" @click="deleteActiveProfile">Delete profile</button><button class="primary" @click="renameActiveProfile(editProfileName)">Save name</button></div>
        <small v-if="profileList.length <= 1">Keep at least one local profile. You can erase all local data from Methodology.</small>
    </ModalDialog>

    <InteractionSettings v-if="interactionSettingsOpen" :preferences="interactionPreferences" :error="interactionError" @save="saveInteraction" @close="interactionSettingsOpen=false" />
    <div v-if="savedNotice" class="toast"><span role="status">{{ savedNotice }}</span><button type="button" @click="savedNotice=''" aria-label="Dismiss message">×</button></div>
  </div>
</template>
