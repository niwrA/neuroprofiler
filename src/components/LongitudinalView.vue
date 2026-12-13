<script setup>
import ParticipantSectionNav from './ParticipantSectionNav.vue'
import {MEASUREMENT_SECTIONS,measurementEntry} from '../experience/section-navigation.js'
import LongitudinalOutcomeSeries from './LongitudinalOutcomeSeries.vue'
import {computed,ref,onMounted,onBeforeUnmount,watch} from 'vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number,guidedReturn:{type:Object,default:null}})
const emit=defineEmits(['navigate','launch-anchor','return-consumed'])
const catalog=props.execute('longitudinal.catalog')
const tomorrow=()=>{const d=new Date();d.setDate(d.getDate()+1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const date=ref(tomorrow()),weeks=ref(8),zone=ref(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'),days=ref([1,3,5,7]),times=ref('08:00, 13:00, 20:00'),windowMinutes=ref(30),protocolIds=ref([catalog.anchors[0].id,catalog.anchors[2].id]),confirmed=ref(false)
const draftPreview=ref(null),previewKey=ref(''),error=ref(''),notice=ref(''),tick=ref(0),selected=ref(''),slotId=ref(''),recordKey=ref('')
const request=computed(()=>({startDate:date.value,weeks:Number(weeks.value),zone:zone.value.trim(),weekdays:[...days.value],localTimes:times.value.split(',').map(s=>s.trim()).filter(Boolean),windowMinutes:Number(windowMinutes.value),protocolIds:[...protocolIds.value]}))
const key=computed(()=>JSON.stringify(request.value)),validPreview=computed(()=>draftPreview.value&&previewKey.value===key.value)
const history=computed(()=>{props.revision;tick.value;return props.execute('longitudinal.history')})
const exposure=computed(()=>{props.revision;return props.execute('longitudinal.exposures')})
const section=ref(measurementEntry(history.value.programmes.length>0,!!props.guidedReturn))
const programme=computed(()=>history.value.programmes.find(p=>p.id===selected.value)||history.value.programmes[0])
const occurrence=computed(()=>programme.value?.occurrences.find(o=>o.id===slotId.value))
const statuses=['completed','late','partial','due','planned','missed','skipped','unavailable','paused','stopped']
const names={completed:'On time',late:'Late',partial:'Partial',due:'Due',planned:'Planned',missed:'Missed',skipped:'Skipped',unavailable:'Clock transition',paused:'Paused',stopped:'Stopped'}
const candidateReview=computed(()=>{
 props.revision;tick.value
 const p=programme.value,o=occurrence.value
 return p&&o?props.execute('longitudinal.attachment-candidates',{id:p.id,occurrenceId:o.id}):{status:'available',records:[],reason:null}
})
const candidates=computed(()=>candidateReview.value.records)
const guidance=computed(()=>{props.revision;tick.value;return programme.value&&occurrence.value?props.execute('longitudinal.snapshot-guidance',{id:programme.value.id,occurrenceId:occurrence.value.id}):null})
const occurrenceFilter=ref('all')
const occurrenceGroups=computed(()=>{const groups=new Map();for(const o of programme.value?.occurrences??[]){const matches=occurrenceFilter.value==='all'||o.id===slotId.value||(occurrenceFilter.value==='actionable'&&['due','partial','missed'].includes(o.status))||(occurrenceFilter.value==='future'&&o.status==='planned')||(occurrenceFilter.value==='history'&&!['planned','due'].includes(o.status));if(!matches)continue;const date=o.plannedLocalTime.slice(0,10);if(!groups.has(date))groups.set(date,[]);groups.get(date).push(o)}return [...groups.entries()]})
function launch(a){if(a.canStart&&programme.value&&occurrence.value)emit('launch-anchor',{id:programme.value.id,occurrenceId:occurrence.value.id,kind:a.kind,variantId:a.id})}
watch(()=>props.guidedReturn,r=>{if(!r)return;section.value='schedule';const p=history.value.programmes.find(x=>x.id===r.id);if(p&&p.occurrences.some(o=>o.id===r.occurrenceId)){selected.value=r.id;slotId.value=r.occurrenceId;recordKey.value='';if(r.recordId){const candidate=candidates.value.find(x=>x.recordId===r.recordId&&x.kind===r.kind&&x.variantId===r.variantId);if(candidate){recordKey.value=candidate.kind+':'+candidate.recordId;notice.value='Result saved. Confirm attachment to the selected occurrence.'}else notice.value='Result saved independently, but it is no longer eligible to attach to this occurrence.'}}else if(r.recordId)notice.value='Result saved independently; the selected occurrence is unavailable.';emit('return-consumed')},{immediate:true})
function run(id,input){try{error.value='';notice.value='';return props.execute(id,input)}catch(e){error.value=e.message;return null}}
function preview(){const p=run('longitudinal.preview',{request:request.value});if(p){draftPreview.value=p;previewKey.value=key.value;confirmed.value=false}}
function create(){if(!validPreview.value||!confirmed.value)return;const p=run('longitudinal.create',{request:request.value,confirmed:true});if(p){selected.value=p.id;slotId.value='';recordKey.value='';draftPreview.value=null;confirmed.value=false;section.value='schedule';notice.value='Programme saved locally.'}}
function command(id,input,message){const x=run(id,input);if(x){notice.value=message;tick.value++}return x}
function transition(type){if(!programme.value)return;if(type==='stop'&&!window.confirm('Stop this programme permanently? Existing evidence will remain.'))return;command('longitudinal.transition',{id:programme.value.id,type,confirmed:true},'Programme updated.')}
function attach(){const r=candidates.value.find(r=>r.kind+':'+r.recordId===recordKey.value);if(!r||!occurrence.value)return;if(command('longitudinal.attach',{id:programme.value.id,occurrenceId:occurrence.value.id,kind:r.kind,recordId:r.recordId,confirmed:true},'Saved result linked.'))recordKey.value=''}
function skip(){if(occurrence.value&&window.confirm('Skip this occurrence? No task score will be created.'))command('longitudinal.skip',{id:programme.value.id,occurrenceId:occurrence.value.id,confirmed:true},'Occurrence skipped.')}
function clearStarts(){if(window.confirm('Clear all retained start markers? Saved test results and programmes remain.'))command('longitudinal.clear-anchor-starts',{confirmed:true},'Start markers cleared.')}
function remove(){if(programme.value&&window.confirm('Delete this programme and its links? Original task records remain.')){if(command('longitudinal.delete',{id:programme.value.id,confirmed:true},'Programme deleted.')){selected.value='';slotId.value='';recordKey.value=''}}}
const timeLabel=r=>{const e=exposure.value.entries.find(x=>x.kind===r.kind&&x.recordId===r.recordId),c=e?.temporalContext?.context;if(!c?.zone)return new Date(r.startedAt).toISOString().slice(0,16).replace('T',' ')+' UTC';const o=c.offsetMinutes,abs=Math.abs(o);return c.localDateTime.replace('T',' ')+' '+c.zone+' (UTC'+(o<0?'-':'+')+String(Math.floor(abs/60)).padStart(2,'0')+':'+String(abs%60).padStart(2,'0')+')'}
const label=r=>catalog.anchors.find(a=>a.id===r.variantId)?.label||r.variantId
let timer;onMounted(()=>{timer=setInterval(()=>tick.value++,30000)});onBeforeUnmount(()=>clearInterval(timer))
</script>
<template>
 <section class="workspace-view longitudinal" aria-label="Longitudinal measurement programmes">
  <header class="page-intro"><p class="eyebrow">Over time</p><h1>Your personal measurement rhythm</h1><p>Explore how your performance varies by returning to the same short activities over several weeks. Choose a rhythm that suits you.</p></header>
  <ParticipantSectionNav :items="MEASUREMENT_SECTIONS" v-model="section" label="Measurement programme views" />
  <section v-show="section==='plan'" class="dashboard-widget">
   <h2>Plan a programme</h2><p>Choose fixed weekly times for four to twelve weeks. Preview the number of activities before deciding whether to save.</p>
   <div class="schedule-fields">
    <label>Start date <input v-model="date" type="date"></label>
    <label>Weeks <input v-model.number="weeks" type="number" min="4" max="12"></label>
    <label>Timezone (IANA) <input v-model="zone" type="text"></label>
    <label>Window in minutes before and after each time <input v-model.number="windowMinutes" type="number" min="5" max="120"></label>
   </div>
   <fieldset><legend>Days of the week</legend><div class="schedule-days"><label v-for="(day,i) in ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']" :key="day"><input type="checkbox" v-model="days" :value="i+1"> {{day}}</label></div></fieldset>
   <label>Local times (comma separated, HH:mm) <input v-model="times" type="text"></label>
   <fieldset><legend>Fixed anchor tasks (all required per snapshot)</legend><label v-for="a in catalog.anchors" :key="a.id"><input type="checkbox" v-model="protocolIds" :value="a.id"> {{a.label}}</label></fieldset>
   <button class="secondary" @click="preview">Preview schedule</button>
   <div v-if="validPreview" class="research-alternative">
    <h3>{{draftPreview.nominalCount}} planned occurrences</h3><p>{{draftPreview.unavailableCount}} unavailable due to clock changes. The schedule uses {{draftPreview.request.zone}} throughout, including travel.</p>
    <p>First: {{draftPreview.occurrences[0]?.plannedLocalTime}} · Last: {{draftPreview.occurrences.at(-1)?.plannedLocalTime}}</p>
    <label><input v-model="confirmed" type="checkbox"> Save this schedule and links locally; participation remains voluntary.</label>
    <button class="primary" :disabled="!confirmed" @click="create">Create programme</button>
   </div>
  </section>
  <p v-if="error" role="alert">{{error}}</p><p v-if="notice" role="status">{{notice}}</p>
  <section v-show="section==='schedule'" class="dashboard-widget"><h2>My programmes</h2><p v-if="history.excludedCount">Some stored programmes could not be validated. Private raw export preserves them; modifications are blocked.</p><div v-if="history.timezoneReview.length" role="status"><p>Some saved schedules differ from this device’s current timezone rules. They remain unchanged in private raw export and cannot be edited until reviewed.</p><ul><li v-for="p in history.timezoneReview" :key="p.id">{{p.startDate}} · {{p.zone}} · {{p.nominalCount}} stored slots · needs timezone review</li></ul></div><div v-if="!programme"><p>No saved programme yet. You can set one up whenever you want.</p><button class="primary" @click="section='plan'">Set up a plan</button></div>
   <template v-else>
    <label for="longitudinal-programme-select">Programme</label><select id="longitudinal-programme-select" :value="programme.id" @change="selected=$event.target.value;slotId='';recordKey=''"><option v-for="p in history.programmes" :key="p.id" :value="p.id">{{p.request.startDate}} · {{p.request.weeks}} weeks · {{p.status}}</option></select>
    <p>{{programme.request.zone}} · {{programme.status}} · {{programme.nominalCount}} planned occurrences</p>
    <p class="participant-summary"><strong>{{programme.counts.due}} due</strong> · {{programme.counts.completed}} on time · {{programme.counts.late}} late · {{programme.counts.planned}} planned</p>
    <details class="participant-disclosure"><summary>All participation counts</summary><div class="schedule-counts"><div v-for="s in statuses" :key="s"><strong>{{programme.counts[s]}}</strong><span>{{names[s]}}</span></div></div></details>
    <p v-if="programme.unresolvedLinks">{{programme.unresolvedLinks}} linked source(s) are unavailable. These cannot count as completed.</p>
    <details class="participant-disclosure"><summary>Manage this programme</summary>
    <button v-if="programme.status==='active'" class="secondary" @click="transition('pause')">Pause</button>
    <button v-if="programme.status==='paused'" class="secondary" @click="transition('resume')">Resume</button>
    <button v-if="programme.status!=='stopped'" class="secondary" @click="transition('stop')">Stop</button>
    <button class="text-button" @click="remove">Delete programme</button></details>
    <h3>Choose an occurrence</h3><p>Planned times are in {{programme.request.zone}}. Saved results show their reported actual local timezone, or UTC if not reported.</p>
    <label for="longitudinal-occurrence-filter">Show occurrences</label><select id="longitudinal-occurrence-filter" v-model="occurrenceFilter"><option value="all">All occurrences</option><option value="actionable">Due, partial or missed</option><option value="future">Upcoming</option><option value="history">History and unavailable</option></select>
    <label for="longitudinal-occurrence-select">Planned occurrence</label><select id="longitudinal-occurrence-select" v-model="slotId" @change="recordKey=''"><option value="">Select a date and time</option><optgroup v-for="[date,rows] in occurrenceGroups" :key="date" :label="date"><option v-for="o in rows" :key="o.id" :value="o.id">{{o.plannedLocalTime.replace('T',' ')}} · {{names[o.status]}}</option></optgroup></select>
    <p v-if="!occurrenceGroups.length">No occurrences in this filter. Choose All occurrences to see the complete schedule.</p>
    <template v-if="occurrence">
     <p>{{names[occurrence.status]}} · {{occurrence.resolvedAnchors}} / {{occurrence.requiredAnchors}} anchors available</p>
     <p v-if="!occurrence.plannedUtc">This civil time is {{occurrence.resolution}} in the selected timezone; no automatic replacement is scheduled.</p>
     <ul v-if="occurrence.links.length"><li v-for="l in occurrence.links" :key="l.record.recordId">{{label(l.record)}} · {{l.timing}}</li></ul>
     <template v-if="programme.status==='active'&&occurrence.plannedUtc&&!occurrence.skippedAt">
      <h4>Required anchor tasks</h4><p>Choose an eligible exact task. Its saved result returns here for separate attachment confirmation. You can also attach an existing eligible saved result.</p>
      <div v-for="a in guidance?.anchors??[]" :key="a.id" class="anchor-guide"><strong>{{a.label}}</strong><span v-if="a.state==='linked'">Linked</span><span v-else-if="a.state==='source_unavailable'">Linked source unavailable</span><template v-else><button v-if="a.canStart" class="secondary" @click="launch(a)">Start {{a.label}}</button><span v-if="a.potentiallyLate">Potentially late</span><span v-if="!a.canStart">{{a.reason}}</span></template></div>
      <label for="longitudinal-result-select">Saved result</label><select id="longitudinal-result-select" v-model="recordKey"><option value="">Select a result</option><option v-for="r in candidates" :key="r.kind+':'+r.recordId" :value="r.kind+':'+r.recordId">{{label(r)}} · {{timeLabel(r)}}</option></select>
      <p v-if="candidateReview.reason" role="status">{{candidateReview.reason}}</p><p v-else-if="!candidates.length">No eligible unlinked saved results for this occurrence.</p>
      <button class="primary" :disabled="!candidates.some(r=>r.kind+':'+r.recordId===recordKey)" @click="attach">Attach selected result</button>
      <button v-if="!occurrence.links.length&&['planned','due'].includes(occurrence.status)" class="secondary" @click="skip">Skip occurrence</button>
     </template>
    </template>
   </template>
  </section>
  <template v-if="section==='details'">
  <section class="dashboard-widget"><h2>Known practice exposure</h2><p>{{exposure.entries.length}} saved completed anchor attempts, including {{exposure.entries.reduce((n,r)=>n+r.practiceTrials,0)}} recorded practice trials. This is not a complete exposure history.</p><p>{{exposure.starts.length}} opted-in anchor starts; {{exposure.starts.filter(r=>r.resultStatus==='no_matching_saved_result').length}} have no matching saved result. These are not additional independent attempts or failed tests.</p><details v-if="exposure.starts.length"><summary>Review retained starts</summary><ul><li v-for="r in exposure.starts" :key="r.kind+':'+r.id">{{new Date(r.startedAt).toISOString().slice(0,16).replace('T',' ')}} UTC · {{r.variantId}} · {{r.resultStatus==='saved_result_available'?'Saved result available':'No matching saved result'}}</li></ul></details><p v-if="exposure.excludedStartCount===null||exposure.excludedStartCount>0" role="status">Some start evidence could not be validated. Private raw export retains it.</p><button v-if="exposure.starts.length||exposure.excludedStartCount===null||exposure.excludedStartCount>0" class="secondary" @click="clearStarts">Clear retained start markers</button><ul><li v-for="l in exposure.limitations" :key="l">{{l}}</li></ul></section>
  <section class="dashboard-widget"><h2>Actual measurement time</h2><p>{{exposure.entries.filter(r=>r.temporalContext.context?.zone).length}} of {{exposure.entries.length}} saved anchors have a reported timezone. {{exposure.entries.filter(r=>r.temporalContext.context?.minutesSinceWaking!=null).length}} have estimated time since waking.</p><p v-if="exposure.entries.some(r=>r.temporalContext.status==='invalid')" role="status">Some saved results have invalid optional time context. Their outcomes are retained.</p><details v-if="exposure.entries.some(r=>r.temporalContext.status==='recorded')"><summary>Review reported time context</summary><ul><li v-for="r in exposure.entries.filter(r=>r.temporalContext.status==='recorded')" :key="r.kind+':'+r.recordId">{{label(r)}} · {{timeLabel(r)}} · {{r.temporalContext.context.minutesSinceWaking===null?'Time awake not reported':r.temporalContext.context.minutesSinceWaking+' min awake (estimated)'}}</li></ul></details><p>Missing time context is not reconstructed. Local clock time and time awake do not establish circadian phase or sleep pressure.</p></section>
  <details class="participant-disclosure"><summary>What these measurements can and cannot tell us</summary><ul><li v-for="l in catalog.limitations" :key="l">{{l}}</li></ul><p>Reminder delivery and practice-adjusted statistical estimates are not yet implemented.</p></details>
  </template>
  <LongitudinalOutcomeSeries v-if="section==='results'" :execute="execute" :revision="revision" :tick="tick" :programme-id="programme?.id??null" :anchors="catalog.anchors" />
 </section>
</template>
<style scoped>
.schedule-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:.75rem}
.longitudinal label{display:block;min-width:0;margin:.4rem 0}.longitudinal input:not([type=checkbox]),.longitudinal select{display:block;width:100%;max-width:100%;min-width:0}.longitudinal fieldset{margin:.75rem 0;border:1px solid currentColor;border-radius:.65rem;min-width:0;padding:.6rem}.schedule-days{display:flex;flex-wrap:wrap;gap:.6rem}
.schedule-counts{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:.5rem;margin:.75rem 0}.schedule-counts div{border:1px solid currentColor;border-radius:.5rem;padding:.45rem;display:grid;gap:.25rem}.schedule-counts strong{font-size:1.35rem}.schedule-counts span{font-size:.8rem}
.anchor-guide{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem;padding:.4rem 0;border-bottom:1px solid currentColor}.anchor-guide span{font-size:.85rem}.longitudinal button{margin:.25rem .25rem .25rem 0}
</style>
