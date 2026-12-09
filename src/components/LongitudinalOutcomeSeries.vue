<script setup>
import {computed,ref} from 'vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number,tick:Number,programmeId:{type:String,default:null},anchors:{type:Array,required:true}})
const scope=ref('all')
const series=computed(()=>{props.revision;props.tick;return props.execute('longitudinal.outcome-series',{programmeId:scope.value==='programme'?props.programmeId:null})})
const count=computed(()=>series.value.groups.reduce((n,g)=>n+g.points.length,0))
const label=id=>props.anchors.find(a=>a.id===id)?.label||id
const timestamp=p=>{const c=p.temporalContext.context;if(!c?.zone)return p.startedAt.slice(0,16).replace('T',' ')+' UTC';const offset=c.offsetMinutes,abs=Math.abs(offset);return c.localDateTime.replace('T',' ')+' '+c.zone+' (UTC'+(offset<0?'-':'+')+String(Math.floor(abs/60)).padStart(2,'0')+':'+String(abs%60).padStart(2,'0')+')'}
const slotNames={not_linked:'No result linked',source_unavailable:'Linked source unavailable',administration_excluded:'Administration not supported in this series',available:'Result available'}
</script>
<template>
 <section class="dashboard-widget longitudinal-series" aria-label="Descriptive outcome series">
  <h2>Observed performance over time</h2>
  <p>Separate series for each protocol and reported administration. Practice counts are known preceding exposures, not adjusted scores.</p>
  <label>Evidence scope
   <select v-model="scope"><option value="all">All saved anchor results</option><option value="programme" :disabled="!programmeId">Selected programme only</option></select>
  </label>
  <p role="status">{{count}} observed outcomes in {{series.groups.length}} administration groups<span v-if="scope==='programme'&&!programmeId">; no programme selected, showing all saved results</span>.</p>
  <p v-if="!count">No eligible outcomes in this scope yet. Missing evidence is not a low score.</p>
  <details v-for="g in series.groups" :key="g.id" class="series-group">
   <summary><strong>{{label(g.variantId)}}</strong> · {{g.points.length}} attempts</summary>
   <p>{{g.version}} · {{g.administration.renderer}} · {{g.administration.responseMethod??g.administration.inputMethod}}<span v-if="g.administration.deviceContext"> · {{g.administration.deviceContext}} · {{g.administration.timingMethod}}</span></p>
   <ol class="series-points">
    <li v-for="p in g.points" :key="p.recordId">
     <strong>{{timestamp(p)}}</strong>
     <p v-if="g.kind==='recall'">{{p.outcome.exactTrials}} / {{p.outcome.completedTrials}} exact sequences · {{p.outcome.positionMatches}} / {{p.outcome.positions}} positions matched</p>
     <p v-else>{{p.outcome.correct}} / {{p.outcome.completedTrials}} correct · {{p.outcome.medianCorrectMs===null?'No correct-response latency':Math.round(p.outcome.medianCorrectMs)+' ms median correct response'}} · {{p.outcome.incorrect}} incorrect, {{p.outcome.early}} early, {{p.outcome.anticipatory}} anticipatory, {{p.outcome.omission}} omitted</p>
     <p class="widget-meta">Same protocol: {{p.priorExposure.sameProtocol.completedAttempts}} preceding saved attempts ({{p.priorExposure.sameProtocol.completedPracticeTrials}} recorded practice trials), {{p.priorExposure.sameProtocol.unmatchedStarts}} earlier unmatched starts. {{p.priorExposure.sameProtocol.overlappingOrTiedSavedAttempts}} overlapping/tied saved attempts.</p>
     <p class="widget-meta">Same reported administration: {{p.priorExposure.sameAdministration.completedAttempts}} preceding saved attempts; {{p.priorExposure.sameAdministration.unmatchedStarts}} unmatched starts.</p>
     <p class="widget-meta">{{p.temporalContext.context?.minutesSinceWaking==null?'Time awake not reported':p.temporalContext.context.minutesSinceWaking+' min awake (estimated)'}} · Pre-task context: {{p.preTask.status.replaceAll('_',' ')}}<span v-if="p.link"> · Linked {{p.link.plannedLocalTime.replace('T',' ')}} {{p.link.zone}} ({{p.link.timing}})</span></p>
    </li>
   </ol>
  </details>
  <details v-if="series.slots.length"><summary>Required anchor slots ({{series.slots.length}})</summary><ul class="series-slots"><li v-for="s in series.slots" :key="s.occurrenceId+':'+s.variantId">{{s.plannedLocalTime.replace('T',' ')}} {{s.zone}} · {{label(s.variantId)}} · {{s.occurrenceStatus}} · {{slotNames[s.status]}}</li></ul></details>
  <p v-if="series.excluded.futureSaved||series.excluded.futureStarts||series.excluded.unsupportedAdministration||series.excluded.conflictingStarts||series.excluded.excludedStartMarkers===null||series.excluded.excludedStartMarkers>0" role="status">Excluded evidence: {{series.excluded.futureSaved}} future results, {{series.excluded.futureStarts}} future starts, {{series.excluded.unsupportedAdministration}} unsupported administration records, {{series.excluded.conflictingStarts}} conflicting starts, {{series.excluded.excludedStartMarkers??'unknown number of'}} malformed/duplicate start markers.</p>
  <details><summary>What this series can and cannot tell you</summary><ul><li v-for="l in series.limitations" :key="l">{{l}}</li></ul></details>
 </section>
</template>
<style scoped>
.longitudinal-series select{display:block;width:100%;max-width:100%}.series-group{border:1px solid currentColor;border-radius:.65rem;padding:.65rem;margin:.5rem 0}.series-group summary{cursor:pointer;overflow-wrap:anywhere}.series-points,.series-slots{padding-inline-start:1.4rem;overflow-wrap:anywhere}.series-points li{padding:.55rem 0;border-bottom:1px solid currentColor}.series-points li:last-child{border-bottom:0}.series-points p{margin:.25rem 0}
</style>
