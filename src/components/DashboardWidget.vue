<script setup>
import { computed } from 'vue'
import { contexts } from '../data.js'
import { FACET_TOPICS } from '../domain/facet-measurement.js'
import { recordedResponseLabel } from '../domain/pilot-response.js'
const props=defineProps({widget:{type:Object,required:true},data:{type:Object,required:true},timelineView:{type:String,required:true},presentation:{type:String,required:true}})
const emit=defineEmits(['action'])
const setting=id=>contexts.find(c=>c.id===id)?.label||id
const time=ts=>new Date(ts).toLocaleString()
const shortTime=ts=>new Date(ts).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
const facetTopic=id=>FACET_TOPICS.find(t=>t.id===id)
const facetLabel=(topic,response)=>facetTopic(topic)?.items.find(i=>i.facetId===response.facetId)?.label||response.facetId
const facetValue=(topic,response)=>recordedResponseLabel(facetTopic(topic)?.items.find(i=>i.facetId===response.facetId)?.options||[],response.responseId)||response.responseId
const chartPoints=computed(()=>{
 const points=props.data.timeline.points
 if(!points.length)return []
 const first=Date.parse(points[0].recordedAt),last=Date.parse(points[points.length-1].recordedAt),range=last-first
 return points.map((p,i)=>({...p,key:i,x:range?112+(Date.parse(p.recordedAt)-first)/range*385:304,y:p.kind==='ordinal'?24+(5-Number(p.responseId.slice(6)))*25:157}))
})
const coverageRows=computed(()=>[
 ['General questionnaire',props.data.summary.generalReported?'Reported':'Not fully answered'],
 ['Reported contexts',props.data.summary.contextCount],
 ['Momentary check-ins',props.data.summary.momentCount],
 ['Recent experiences',props.data.summary.experienceCount],
 ['Focused check-ins',props.data.summary.focusedCount],
 ['Observation plans',props.data.summary.planCount],
])
</script>
<template>
 <article class="dashboard-widget" :data-widget="widget.id">
  <header><h2>{{ widget.title }}</h2><span v-if="widget.id==='questions'" class="widget-status">Untested</span></header>
  <template v-if="widget.id==='latest'">
    <template v-if="data.latest.moment">
      <p class="widget-meta">{{ time(data.latest.moment.recordedAt) }} · {{ setting(data.latest.moment.contextId) }} · {{ data.latest.moment.activity }}</p>
      <dl class="widget-values"><div v-for="r in data.latest.moment.responses.filter(r=>r.kind==='ordinal')" :key="r.fieldId"><dt>{{ r.fieldLabel }}</dt><dd>{{ r.label }}</dd></div></dl>
      <details v-if="data.latest.moment.responses.some(r=>r.kind==='missing')"><summary>Other answers</summary><dl class="widget-values"><div v-for="r in data.latest.moment.responses.filter(r=>r.kind==='missing')" :key="r.fieldId"><dt>{{ r.fieldLabel }}</dt><dd>{{ r.label }}</dd></div></dl></details>
      <p class="widget-meta">Your latest report, not a prediction of your current state.</p>
    </template>
    <p v-else>No momentary check-in yet. You can record one when you want.</p>
  </template>
  <template v-else-if="widget.id==='timeline'">
    <p v-if="!data.timeline.points.length">No recorded energy observations yet. No example values are shown.</p>
    <template v-else>
     <svg v-if="timelineView==='plot'" viewBox="0 0 520 205" class="dashboard-plot" role="img" aria-label="Recent recorded energy categories; missing answers shown separately, no interpolation">
       <g v-for="(label,i) in ['Very high','High','Moderate','Low','Very little','Missing']" :key="label">
         <text x="100" :y="28+i*25+(i===5?4:0)" text-anchor="end" fill="currentColor" font-size="12">{{ label }}</text>
         <line x1="108" x2="505" :y1="24+i*25+(i===5?8:0)" :y2="24+i*25+(i===5?8:0)" stroke="currentColor" stroke-opacity=".15"/>
       </g>
       <g v-for="point in chartPoints" :key="point.key">
         <circle v-if="point.kind==='ordinal'" :cx="point.x" :cy="point.y" r="5" class="dashboard-point"><title>{{ time(point.recordedAt) }} · {{ point.label }}</title></circle>
         <rect v-else :x="point.x-4" :y="point.y-4" width="8" height="8" fill="none" stroke="currentColor"><title>{{ time(point.recordedAt) }} · {{ point.label }}</title></rect>
       </g>
       <text x="108" y="188" fill="currentColor" font-size="11">{{ shortTime(chartPoints[0].recordedAt) }}</text>
       <text x="505" y="188" fill="currentColor" font-size="11" text-anchor="end">{{ shortTime(chartPoints[chartPoints.length-1].recordedAt) }}</text>
     </svg>
     <details v-if="timelineView==='plot'"><summary>Read the observations</summary><ul class="widget-records"><li v-for="(p,i) in data.timeline.points.slice().reverse()" :key="i">{{ shortTime(p.recordedAt) }} · {{ setting(p.contextId) }} · <b>{{ p.label }}</b></li></ul></details>
     <ul v-else class="widget-records"><li v-for="(p,i) in data.timeline.points.slice().reverse()" :key="i"><span>{{ shortTime(p.recordedAt) }} · {{ setting(p.contextId) }}</span><b>{{ p.label }}</b></li></ul>
     <p class="widget-meta">Up to 12 actual reports, ordered by time. No estimated values between points.</p>
    </template>
  </template>
  <template v-else-if="widget.id==='experiences'">
    <p v-if="!data.experiences.experiences.length">No recent experience entries. You can describe an occasion without completing a questionnaire.</p>
    <article v-for="(entry,i) in data.experiences.experiences" :key="i" class="widget-entry">
      <h3>{{ facetTopic(entry.topicId)?.label||entry.topicId }}</h3>
      <p class="widget-meta">{{ entry.occasionDate }} · {{ setting(entry.contextId) }}</p>
      <dl class="widget-values"><div v-for="r in entry.responses.filter(r=>r.kind==='ordinal')" :key="r.facetId"><dt>{{ facetLabel(entry.topicId,r) }}</dt><dd>{{ facetValue(entry.topicId,r) }}</dd></div></dl>
      <p v-if="entry.responses.every(r=>r.kind!=='ordinal')" class="widget-meta">Conditions only; no substantive facet answer recorded.</p>
    </article>
    <p class="widget-meta">Recalled experiences, not objective performance or a single score.</p>
  </template>
  <template v-else-if="widget.id==='questions'">
    <p>These are conceptual possibilities to explore, not conclusions about you.</p>
    <details v-for="q in data.questions.questions" :key="q.id"><summary>{{ q.title }}</summary><p>{{ q.prediction }}</p><small>Untested candidate relationship</small></details>
  </template>
  <template v-else-if="widget.id==='plans'">
    <p v-if="!data.plans.count">No observation plans. There is nothing you need to do.</p>
    <template v-else><p><b>{{ data.plans.collecting }}</b> collecting · {{ data.plans.count }} saved</p>
    <div v-for="p in data.plans.plans" :key="p.id" class="widget-entry"><h3>{{ p.title }}</h3><p class="widget-meta">{{ setting(p.contextId) }} · {{ p.status }} · {{ time(p.endsAt) }}</p></div></template>
    <p class="widget-meta">Plans are voluntary and naturalistic. No required target.</p>
  </template>
  <template v-else-if="widget.id==='summary'">
    <dl class="widget-values"><div v-for="row in coverageRows" :key="row[0]"><dt>{{ row[0] }}</dt><dd>{{ row[1] }}</dd></div></dl>
    <p class="widget-meta">Coverage only, not a performance score or evidence of validity.</p>
  </template>
  <button class="widget-action" @click="emit('action',widget.action)">{{ {latest:'Open momentary log',timeline:'Explore observations',experiences:'Explore experiences',questions:'Open functional model',plans:'Open research plans',summary:'Explore profile'}[widget.id] }} →</button>
 </article>
</template>
