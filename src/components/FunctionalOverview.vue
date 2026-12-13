<script setup>
import ParticipantSectionNav from './ParticipantSectionNav.vue'
import {PROFILE_SECTIONS} from '../experience/section-navigation.js'
import {computed,onMounted,ref} from 'vue'
import {contexts} from '../data.js'
import ExplorationReport from './ExplorationReport.vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number,selection:{type:Object,required:true}})
const pageHeading=ref(null),section=ref('topics')
onMounted(()=>pageHeading.value?.focus({preventScroll:true}))
const emit=defineEmits(['update:selection','relation','navigate','action'])
const contextId=computed({get:()=>props.selection.contextId,set:v=>emit('update:selection',{...props.selection,contextId:v})})
const topicId=computed({get:()=>props.selection.topicId,set:v=>emit('update:selection',{...props.selection,topicId:v})})
const data=computed(()=>{props.revision;return props.execute('model.overview',{contextId:contextId.value,topicId:topicId.value})})
const selected=computed(()=>data.value.selected)
const setting=id=>id==='all'?'All settings':contexts.find(c=>c.id===id)?.label||id
const stamp=value=>new Date(value).toLocaleString()
const countLabel=(n,singular,plural=singular+'s')=>n+' '+(n===1?singular:plural)
const topicSummary=t=>[
 t.ordinal?countLabel(t.ordinal,'frequency report'):'',
 t.variable?countLabel(t.variable,'variable response'):'',
 t.missing?countLabel(t.missing,'missing response'):'',
 t.appraisals?countLabel(t.appraisals,'evaluation'):'',
 t.occasions?countLabel(t.occasions,'occasion'):'',
 t.unassignedTaskAttempts?countLabel(t.unassignedTaskAttempts,'task attempt')+' (no setting)':''
].filter(Boolean).join(' · ')||'No recorded responses'
</script>
<template>
 <section class="workspace-view functional-overview" aria-label="Functional overview">
  <header class="functional-overview-header">
   <div><p class="eyebrow">My profile</p><h1 ref="pageHeading" tabindex="-1">How you function</h1><p>Explore your experiences, preferences and observations. This is a developing picture of you, not a personality type or a fitted brain model.</p></div>
   <div class="overview-setting"><label for="overview-setting" id="overview-setting-label">Setting</label><select id="overview-setting" aria-labelledby="overview-setting-label" v-model="contextId"><option v-for="id in data.contextIds" :key="id" :value="id">{{ setting(id) }}</option></select></div>
  </header>
  <ParticipantSectionNav :items="PROFILE_SECTIONS" v-model="section" label="Explore your profile" />
  <div v-if="section==='topics'" class="overview-topic-layout">
   <aside class="dashboard-widget overview-topic-list">
    <h2>Functional topics</h2><p>Select a topic to inspect its evidence.</p>
    <div class="overview-mobile-topic"><label id="overview-topic-mobile-label" for="overview-topic-mobile">Select functional topic</label><select id="overview-topic-mobile" aria-labelledby="overview-topic-mobile-label" v-model="topicId"><option v-for="t in data.topics" :key="t.id" :value="t.id">{{ t.label }} — {{ topicSummary(t) }}</option></select></div>
    <div class="overview-desktop-topics" role="group" aria-label="Select functional topic">
     <button v-for="t in data.topics" :key="t.id" type="button" class="overview-topic" :aria-pressed="t.id===topicId" @click="topicId=t.id"><b>{{ t.label }}</b><small>{{ topicSummary(t) }}</small></button>
    </div>
   </aside>
   <div class="overview-topic-detail">
    <section class="dashboard-widget" aria-labelledby="selected-topic-title">
     <p class="eyebrow">Selected functional topic</p><h2 id="selected-topic-title">{{ selected.label }}</h2>
     <h3>Reported tendencies and preferences</h3>
     <p v-if="!selected.inquiry.length">No completed inquiry in this setting. This is a coverage gap, not evidence that a characteristic is absent.</p>
     <details v-for="group in selected.inquiry" :key="group.id" open>
      <summary>{{ setting(group.contextId) }} · {{ stamp(group.recordedAt) }}</summary>
      <dl class="overview-responses"><div v-for="item in group.items" :key="item.itemId"><dt>{{ item.text }} <small>{{ item.facet.replaceAll('_',' ') }}</small></dt><dd :data-response-status="item.status">{{ item.label }}</dd></div></dl>
      <small>Four-week retrospective report · {{ group.version }}</small>
     </details>
     <p class="widget-meta">Newest inquiry in each setting. Unasked and missing responses are shown explicitly. Earlier records remain in the private export.</p>
     <button class="secondary" @click="emit('navigate','inquiry')">Open functional inquiry</button>
    </section>
    <section class="dashboard-widget">
     <h3>Personal evaluations and conditions</h3>
     <p v-if="!selected.appraisalCount">No evaluation recorded for this topic and setting. No desire for change is inferred.</p>
     <ExplorationReport v-for="entry in selected.appraisals" :key="entry.id" :entry="entry" :setting-label="setting(entry.contextId)" show-version />
     <p v-if="selected.appraisalCount>selected.appraisals.length" class="widget-meta">Showing the four newest of {{ selected.appraisalCount }} reports.</p>
     <button class="secondary" @click="emit('navigate','exploration')">Open personal exploration</button>
    </section>
    <section class="dashboard-widget">
     <h3>Specific recalled occasions</h3>
     <p v-if="!selected.occasionCount">No recalled occasion for this topic and setting in the current occasion instrument.</p>
     <details v-for="entry in selected.occasions" :key="entry.id"><summary>{{ entry.occasionDate }} · {{ setting(entry.contextId) }}</summary><dl class="overview-responses"><div v-for="r in entry.responses" :key="r.id"><dt>{{ r.label }}<small>{{ r.question }}</small></dt><dd>{{ r.responseLabel }}</dd></div></dl><dl class="overview-responses"><div v-for="c in entry.conditions" :key="c.id"><dt>{{ c.label }}</dt><dd>{{ c.value }}</dd></div></dl><small>One recalled occasion · {{ entry.instrumentVersion }} · recorded {{ stamp(entry.recordedAt) }}</small></details>
     <p v-if="selected.occasionCount>selected.occasions.length" class="widget-meta">Showing four newest of {{ selected.occasionCount }} occasions.</p>
     <button class="secondary" @click="emit('action','observe.facet')">Open recent experience reports</button>
    </section>
    <section v-if="topicId==='memory'" class="dashboard-widget">
     <h3>Interactive recall task performance</h3><p>Performance under distinct task protocols, not estimates of general memory capacity. No real-life setting is recorded.</p>
     <p v-if="contextId!=='all'">Switch to All settings to inspect unassigned task attempts. They cannot be attributed to {{ setting(contextId) }}.</p>
     <article v-for="protocol in selected.taskProtocols" :key="protocol.id" class="widget-entry"><h4>{{ protocol.responseOrder==='forward'?'Forward recall':'Reverse recall' }} · {{ protocol.modality }}</h4><p v-if="!protocol.latest">No saved attempt.</p><template v-else><p>{{ countLabel(protocol.count,'attempt') }} · newest {{ stamp(protocol.latest.recordedAt) }}</p><dl class="overview-responses"><div><dt>Exact sequences</dt><dd>{{ protocol.latest.summary.exactTrials }}/{{ protocol.latest.summary.completedTrials }}</dd></div><div><dt>Correct digit positions</dt><dd>{{ protocol.latest.summary.positionMatches }}/{{ protocol.latest.summary.positions }}</dd></div><div><dt>Reported effort</dt><dd>{{ protocol.latest.effort.replaceAll('_',' ') }}</dd></div></dl><small>Protocol {{ protocol.id }} · version {{ protocol.latest.version }} · response method {{ protocol.latest.administration.responseMethod }}</small></template></article>
     <button class="secondary" @click="emit('navigate','interactive')">Open task history</button>
    </section>
   </div>
  </div>
  <template v-if="section==='evidence'">
  <section class="dashboard-widget profile-evidence" aria-label="Recorded evidence sources"><h2>Recorded evidence</h2><p>Counts describe records, not ability, importance or completeness. The setting filter applies to reports with a recorded setting only.</p><div class="profile-evidence-rows">
   <div class="profile-evidence-row"><h3>Functional inquiries</h3><strong>{{ data.coverage.inquiries }}</strong><p>{{ data.coverage.inquirySettings }} settings with a saved inquiry</p><button class="widget-action" @click="emit('navigate','inquiry')">Open inquiries →</button></div>
   <div class="profile-evidence-row"><h3>Personal evaluations</h3><strong>{{ data.coverage.explorations }}</strong><p>Appraisals, intentions and optional contrasts</p><button class="widget-action" @click="emit('navigate','exploration')">Explore what matters →</button></div>
   <div class="profile-evidence-row"><h3>Momentary check-ins</h3><strong>{{ data.coverage.moments }}</strong><p>Reported states and conditions</p><button class="widget-action" @click="emit('action','observe.moment')">Open log →</button></div>
   <div class="profile-evidence-row"><h3>Recalled occasions</h3><strong>{{ data.coverage.occasions }}</strong><p>Separate reports of behavior, effort and after-effects</p><button class="widget-action" @click="emit('action','observe.facet')">Open experiences →</button></div>
   <div class="profile-evidence-row"><h3>Physiological observations</h3><strong>{{ data.coverage.physiology }}</strong><p>Sleep history, hunger, irritability and optional measured signals</p><button class="widget-action" @click="emit('action','observe.physiology')">Open physiology →</button></div>
   <div class="profile-evidence-row"><h3>Hormonal and lifespan context</h3><strong>{{ data.coverage.unassignedEndocrineReports }}</strong><p>All voluntary dated reports; not assigned to a setting</p><button class="widget-action" @click="emit('action','observe.endocrine')">Open hormonal context →</button></div>
   <div class="profile-evidence-row"><h3>Interactive tasks</h3><strong>{{ data.coverage.unassignedTaskAttempts }}</strong><p>All saved attempts; real-life setting not recorded</p><button class="widget-action" @click="emit('navigate','interactive')">Open recall tasks →</button><button class="widget-action" @click="emit('navigate','response-speed')">Response speed →</button><button class="widget-action" @click="emit('navigate','pattern-task')">Pattern tasks →</button><button class="widget-action" @click="emit('navigate','cognition')">Cognitive processes and performance →</button></div>
  </div>
  </section>
  <section class="dashboard-widget overview-state"><h2>Reported state in context</h2><p>Latest saved moment per setting, not a reconstruction of current or continuous state.</p><p v-if="!data.recentMoments.length">No momentary reports in this selection.</p>
   <details v-for="moment in data.recentMoments" :key="moment.id"><summary>{{ setting(moment.contextId) }} · {{ stamp(moment.recordedAt) }} · {{ moment.activity }}</summary><dl class="overview-responses"><div v-for="r in moment.responses" :key="r.fieldId"><dt>{{ r.label }}</dt><dd>{{ r.responseLabel }}</dd></div></dl><small>{{ moment.instrumentVersion }}</small></details>
   <button class="secondary" @click="emit('action','observe.moment')">Inspect momentary observations</button>
  </section>
  </template>
  <template v-if="section==='questions'">
  <section class="dashboard-widget"><h2>Candidate relationships and open questions</h2><p>These are the existing research questions, not inferred connections in your brain. Counts come from the original momentary-pair analysis for the selected setting.</p>
   <div class="overview-questions"><article v-for="q in data.questions" :key="q.id" class="research-alternative"><p class="eyebrow">Untested candidate</p><h3>{{ q.title }}</h3><p>{{ q.prediction }}</p><p>{{ q.usableEpisodes }} usable pairs · {{ q.displayableStrata }} groups meeting the descriptive display rule</p><button class="secondary" @click="emit('relation',q.id,contextId)">Inspect evidence and alternatives →</button></article></div>
  </section>
  <details class="participant-disclosure"><summary>Other evidence and interpretive boundaries</summary><ul><li v-for="limit in data.limits" :key="limit">{{ limit }}</li></ul><div class="dashboard-top-actions"><button class="secondary" @click="emit('navigate','map')">Original questionnaire map</button><button class="secondary" @click="emit('navigate','patterns')">Original patterns and focused research</button><button class="secondary" @click="emit('action','research.plans')">Observation plans</button><button class="secondary" @click="emit('action','research.evidence')">Instrument and evidence review</button></div></details>
  </template>
 </section>
</template>
