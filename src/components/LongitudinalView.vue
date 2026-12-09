<script setup>
import {computed,ref,onMounted,onBeforeUnmount} from 'vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const emit=defineEmits(['navigate'])
const catalog=props.execute('longitudinal.catalog')
const tomorrow=()=>{const d=new Date();d.setDate(d.getDate()+1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
const date=ref(tomorrow()),weeks=ref(8),zone=ref(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'),days=ref([1,3,5,7]),times=ref('08:00, 13:00, 20:00'),windowMinutes=ref(30),protocolIds=ref([catalog.anchors[0].id,catalog.anchors[2].id]),confirmed=ref(false)
const draftPreview=ref(null),previewKey=ref(''),error=ref(''),notice=ref(''),tick=ref(0),selected=ref(''),slotId=ref(''),recordKey=ref('')
const request=computed(()=>({startDate:date.value,weeks:Number(weeks.value),zone:zone.value.trim(),weekdays:[...days.value],localTimes:times.value.split(',').map(s=>s.trim()).filter(Boolean),windowMinutes:Number(windowMinutes.value),protocolIds:[...protocolIds.value]}))
const key=computed(()=>JSON.stringify(request.value)),validPreview=computed(()=>draftPreview.value&&previewKey.value===key.value)
const history=computed(()=>{props.revision;tick.value;return props.execute('longitudinal.history')})
const exposure=computed(()=>{props.revision;return props.execute('longitudinal.exposures')})
const programme=computed(()=>history.value.programmes.find(p=>p.id===selected.value)||history.value.programmes[0])
const occurrence=computed(()=>programme.value?.occurrences.find(o=>o.id===slotId.value))
const statuses=['completed','late','partial','due','planned','missed','skipped','unavailable','paused','stopped']
const names={completed:'On time',late:'Late',partial:'Partial',due:'Due',planned:'Planned',missed:'Missed',skipped:'Skipped',unavailable:'Clock transition',paused:'Paused',stopped:'Stopped'}
const candidates=computed(()=>{
 const p=programme.value,o=occurrence.value;if(!p||!o?.plannedUtc||o.skippedAt)return []
 const open=Date.parse(o.plannedUtc)-p.request.windowMinutes*60000
 const used=new Set(history.value.programmes.flatMap(q=>q.occurrences.flatMap(s=>s.links.map(l=>l.record.kind+':'+l.record.recordId))))
 const next=p.occurrences.slice(p.occurrences.indexOf(o)+1).find(s=>s.plannedUtc),cutoff=next?Date.parse(next.plannedUtc)-p.request.windowMinutes*60000:Date.parse(o.plannedUtc)+p.request.windowMinutes*60000+86400000
 return history.value.eligibleRecords.filter(r=>p.anchors.some(a=>a.id===r.variantId&&a.version===r.version)&&!used.has(r.kind+':'+r.recordId)&&!o.links.some(l=>l.record.variantId===r.variantId)&&Date.parse(r.startedAt)>=Math.max(open,Date.parse(p.createdAt))&&Date.parse(r.recordedAt)<cutoff)
})
function run(id,input){try{error.value='';notice.value='';return props.execute(id,input)}catch(e){error.value=e.message;return null}}
function preview(){const p=run('longitudinal.preview',{request:request.value});if(p){draftPreview.value=p;previewKey.value=key.value;confirmed.value=false}}
function create(){if(!validPreview.value||!confirmed.value)return;const p=run('longitudinal.create',{request:request.value,confirmed:true});if(p){selected.value=p.id;slotId.value='';recordKey.value='';draftPreview.value=null;confirmed.value=false;notice.value='Programme saved locally.'}}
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
  <header class="page-intro"><p class="eyebrow">Research · repeated measurement</p><h1>Your personal measurement rhythm</h1><p>Choose fixed weekly times for four to twelve weeks. Keep measurement protocols stable and review participation separately from task performance. No diagnosis or fitted cycle is inferred.</p></header>
  <section class="dashboard-widget">
   <h2>Plan a programme</h2>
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
  <section class="dashboard-widget"><h2>My programmes</h2><p v-if="history.excludedCount">Some stored programmes could not be validated. Private raw export preserves them; modifications are blocked.</p><div v-if="history.timezoneReview.length" role="status"><p>Some saved schedules differ from this device’s current timezone rules. They remain unchanged in private raw export and cannot be edited until reviewed.</p><ul><li v-for="p in history.timezoneReview" :key="p.id">{{p.startDate}} · {{p.zone}} · {{p.nominalCount}} stored slots · needs timezone review</li></ul></div><p v-if="!programme">No saved programme.</p>
   <template v-else>
    <label>Programme <select :value="programme.id" @change="selected=$event.target.value;slotId='';recordKey=''"><option v-for="p in history.programmes" :key="p.id" :value="p.id">{{p.request.startDate}} · {{p.request.weeks}} weeks · {{p.status}}</option></select></label>
    <p>{{programme.request.zone}} · {{programme.status}} · {{programme.nominalCount}} planned occurrences</p>
    <div class="schedule-counts"><div v-for="s in statuses" :key="s"><strong>{{programme.counts[s]}}</strong><span>{{names[s]}}</span></div></div>
    <p v-if="programme.unresolvedLinks">{{programme.unresolvedLinks}} linked source(s) are unavailable. These cannot count as completed.</p>
    <button v-if="programme.status==='active'" class="secondary" @click="transition('pause')">Pause</button>
    <button v-if="programme.status==='paused'" class="secondary" @click="transition('resume')">Resume</button>
    <button v-if="programme.status!=='stopped'" class="secondary" @click="transition('stop')">Stop</button>
    <button class="text-button" @click="remove">Delete programme</button>
    <h3>Choose an occurrence</h3><p>Planned times are in {{programme.request.zone}}. Saved results show their reported actual local timezone, or UTC if not reported.</p>
    <label>Planned occurrence <select v-model="slotId" @change="recordKey=''"><option value="">Select a date and time</option><option v-for="o in programme.occurrences" :key="o.id" :value="o.id">{{o.plannedLocalTime.replace('T',' ')}} · {{names[o.status]}}</option></select></label>
    <template v-if="occurrence">
     <p>{{names[occurrence.status]}} · {{occurrence.resolvedAnchors}} / {{occurrence.requiredAnchors}} anchors available</p>
     <p v-if="!occurrence.plannedUtc">This civil time is {{occurrence.resolution}} in the selected timezone; no automatic replacement is scheduled.</p>
     <ul v-if="occurrence.links.length"><li v-for="l in occurrence.links" :key="l.record.recordId">{{label(l.record)}} · {{l.timing}}</li></ul>
     <template v-if="programme.status==='active'&&occurrence.plannedUtc&&!occurrence.skippedAt">
      <p>Complete an anchor task, return here, and explicitly attach its saved result to this occurrence. The programme never assigns records automatically.</p>
      <button v-if="programme.anchors.some(a=>a.kind==='recall')" class="secondary" @click="emit('navigate','interactive')">Open recall tasks</button>
      <button v-if="programme.anchors.some(a=>a.kind==='response')" class="secondary" @click="emit('navigate','response-speed')">Open response tasks</button>
      <label>Saved result <select v-model="recordKey"><option value="">Select a result</option><option v-for="r in candidates" :key="r.kind+':'+r.recordId" :value="r.kind+':'+r.recordId">{{label(r)}} · {{timeLabel(r)}}</option></select></label>
      <button class="primary" :disabled="!recordKey" @click="attach">Attach selected result</button>
      <button v-if="!occurrence.links.length&&['planned','due'].includes(occurrence.status)" class="secondary" @click="skip">Skip occurrence</button>
     </template>
    </template>
   </template>
  </section>
  <section class="dashboard-widget"><h2>Known practice exposure</h2><p>{{exposure.entries.length}} saved completed anchor attempts, including {{exposure.entries.reduce((n,r)=>n+r.practiceTrials,0)}} recorded practice trials. This is not a complete exposure history.</p><p>{{exposure.starts.length}} opted-in anchor starts; {{exposure.starts.filter(r=>r.resultStatus==='no_matching_saved_result').length}} have no matching saved result. These are not additional independent attempts or failed tests.</p><details v-if="exposure.starts.length"><summary>Review retained starts</summary><ul><li v-for="r in exposure.starts" :key="r.kind+':'+r.id">{{new Date(r.startedAt).toISOString().slice(0,16).replace('T',' ')}} UTC · {{r.variantId}} · {{r.resultStatus==='saved_result_available'?'Saved result available':'No matching saved result'}}</li></ul></details><p v-if="exposure.excludedStartCount===null||exposure.excludedStartCount>0" role="status">Some start evidence could not be validated. Private raw export retains it.</p><button v-if="exposure.starts.length||exposure.excludedStartCount===null||exposure.excludedStartCount>0" class="secondary" @click="clearStarts">Clear retained start markers</button><ul><li v-for="l in exposure.limitations" :key="l">{{l}}</li></ul></section>
  <section class="dashboard-widget"><h2>Actual measurement time</h2><p>{{exposure.entries.filter(r=>r.temporalContext.context?.zone).length}} of {{exposure.entries.length}} saved anchors have a reported timezone. {{exposure.entries.filter(r=>r.temporalContext.context?.minutesSinceWaking!=null).length}} have estimated time since waking.</p><p v-if="exposure.entries.some(r=>r.temporalContext.status==='invalid')" role="status">Some saved results have invalid optional time context. Their outcomes are retained.</p><details v-if="exposure.entries.some(r=>r.temporalContext.status==='recorded')"><summary>Review reported time context</summary><ul><li v-for="r in exposure.entries.filter(r=>r.temporalContext.status==='recorded')" :key="r.kind+':'+r.recordId">{{label(r)}} · {{timeLabel(r)}} · {{r.temporalContext.context.minutesSinceWaking===null?'Time awake not reported':r.temporalContext.context.minutesSinceWaking+' min awake (estimated)'}}</li></ul></details><p>Missing time context is not reconstructed. Local clock time and time awake do not establish circadian phase or sleep pressure.</p></section>
  <section class="dashboard-widget"><h2>Interpretive boundaries</h2><ul><li v-for="l in catalog.limitations" :key="l">{{l}}</li></ul><p>Reminder delivery and practice-adjusted statistical estimates are not yet implemented.</p></section>
 </section>
</template>
<style scoped>
.schedule-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:.75rem}
.longitudinal label{display:block;min-width:0;margin:.4rem 0}.longitudinal input:not([type=checkbox]),.longitudinal select{display:block;width:100%;max-width:100%;min-width:0}.longitudinal fieldset{margin:.75rem 0;border:1px solid currentColor;border-radius:.65rem;min-width:0;padding:.6rem}.schedule-days{display:flex;flex-wrap:wrap;gap:.6rem}
.schedule-counts{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:.5rem;margin:.75rem 0}.schedule-counts div{border:1px solid currentColor;border-radius:.5rem;padding:.45rem;display:grid;gap:.25rem}.schedule-counts strong{font-size:1.35rem}.schedule-counts span{font-size:.8rem}
.longitudinal button{margin:.25rem .25rem .25rem 0}
</style>
