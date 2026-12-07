<script setup>
import { computed, reactive, ref, watch, onMounted, onUnmounted } from 'vue'
import { CANDIDATE_RELATIONS, PAIR_POLICY } from '../domain/functional-model.js'
import { ACTIVITY_OPTIONS, DYNAMIC_FIELDS } from '../domain/individual-dynamics.js'
import { PLAN_INTERVALS } from '../domain/personal-research-design.js'
import {contexts as allContexts} from '../data.js'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:{type:Number,required:true},contexts:{type:Array,required:true},initialScope:{type:Object,default:null},storageError:{type:String,default:''}})
const emit=defineEmits(['save','stop','delete','observe'])
const blank=()=>({relationId:'effort-energy',contextId:'',activity:'',baseline:'',intervalBand:'',durationDays:7,reason:'',consent:false})
const requestedRelation=CANDIDATE_RELATIONS.find(r=>r.id===props.initialScope?.relationId)
const requestedSetting=allContexts.find(c=>c.id===props.initialScope?.contextId)
const canUseSetting=props.contexts.some(c=>c.id===requestedSetting?.id)
const draft=reactive({...blank(),...(requestedRelation?{relationId:requestedRelation.id}:{}),...(canUseSetting?{contextId:requestedSetting.id}:{})})
const heading=ref(null)
const error=ref('')
const now=ref(new Date().toISOString())
const options=computed(()=>{props.revision;return props.execute('research.design-options',{relationId:draft.relationId})})
const contextLabel=id=>props.contexts.find(c=>c.id===id)?.label||id
const relationLabel=id=>CANDIDATE_RELATIONS.find(r=>r.id===id)?.title||id
const categoryLabel=plan=>DYNAMIC_FIELDS.find(f=>f.id===CANDIDATE_RELATIONS.find(r=>r.id===plan.relationId)?.outcome)?.options.find(o=>o.id===plan.baseline)?.label||plan.baseline
const time=ts=>new Date(ts).toLocaleString()
const reviews=computed(()=>{props.revision;now.value;return props.execute('research.review-plans')})
function refresh(){now.value=new Date().toISOString()}
let interval
onMounted(()=>{interval=setInterval(refresh,60000);if(requestedRelation)heading.value?.focus({preventScroll:true})})
onUnmounted(()=>clearInterval(interval))
watch(()=>draft.relationId,()=>{draft.baseline='';draft.consent=false})
watch(()=>reviews.value.map(entry=>entry.plan.id),(next,previous)=>{
 refresh()
 if(next.length>previous.length){Object.assign(draft,blank());error.value=''}
})
watch(()=>props.revision,refresh)
function chooseStratum(stratum){
 draft.contextId=stratum.contextId
 draft.activity=stratum.activity
 draft.baseline=stratum.baseline
 draft.intervalBand=stratum.intervalBand
 draft.consent=false
}
function save(){
 error.value=''
 try{emit('save',{...draft})}
 catch(e){error.value=e.message}
}
function exportDefinition(){downloadJson(props.execute('export.definition',{definitionId:'design'}),'neuroprofiler-observation-design-v12-DRAFT.json')}
</script>
<template>
 <section class="observation-design" aria-label="Personal observation plans">
   <div class="research-alternative">
     <span class="section-kicker">Choose a question</span>
     <h2 ref="heading" tabindex="-1">What would you like to understand?</h2>
     <p v-if="requestedRelation">The forward relationship is selected. Review the scope and choose whether to save.</p>
     <p v-if="requestedSetting&&!canUseSetting">{{ requestedSetting.label }} is not available in this profile. Choose another setting or update your profile settings.</p>
     <p>These are possible relationships, not established mechanisms. Choose a question for your own understanding, not to maximize a score. If you have no question, there is nothing you need to do here.</p>
     <label for="design-relation">Candidate relationship</label>
     <select id="design-relation" v-model="draft.relationId"><option v-for="r in CANDIDATE_RELATIONS" :key="r.id" :value="r.id">{{ r.title }}</option></select>
     <p><b>Proposed observation:</b> {{ options.relation.prediction }}</p>
     <details><summary>Competing explanations</summary><ul><li v-for="a in options.relation.alternatives" :key="a">{{ a }}</li></ul></details>
     <p><b>Existing coverage:</b> {{ options.usablePairs }} eligible reported pairs, {{ options.displayableStrata }} groups with a descriptive contrast.</p>
     <p>{{ options.note }}</p>
     <details v-if="options.observedStrata.length"><summary>Inspect recorded comparison groups ({{ options.observedStrata.length }})</summary>
       <div v-for="(stratum,index) in options.observedStrata" :key="index" class="research-alternative">
         <p>{{ contextLabel(stratum.contextId) }} · {{ stratum.activity }} · starting outcome: {{ stratum.baselineLabel }} · {{ stratum.intervalBand }}</p>
         <p>Low exposure: {{ stratum.low }} pairs; high exposure: {{ stratum.high }} pairs.</p>
         <button class="secondary" :disabled="!contexts.some(c=>c.id===stratum.contextId)" @click="chooseStratum(stratum)">Use this scope</button>
       </div>
     </details>
     <p v-else>No recorded groups yet. You may choose a question without existing observations, or leave this empty.</p>
   </div>
   <form class="research-alternative" @submit.prevent="save">
     <h2>Set up an optional observation plan</h2>
     <p>Fix the scope before collecting new observations. Use existing momentary check-ins when naturally convenient. Do not intentionally increase stress, pressure, fatigue, unwanted stimulation or mental effort for this plan.</p>
     <div class="design-fields">
       <div><label for="design-setting">Setting</label><select id="design-setting" v-model="draft.contextId" required><option disabled value="">Choose setting</option><option v-for="c in contexts" :key="c.id" :value="c.id">{{ c.label }}</option></select></div>
       <div><label for="design-activity">Starting activity</label><select id="design-activity" v-model="draft.activity" required><option disabled value="">Choose activity</option><option v-for="a in ACTIVITY_OPTIONS.filter(a=>a!=='unknown')" :key="a">{{ a }}</option></select></div>
       <div><label for="design-baseline">Starting outcome category</label><select id="design-baseline" v-model="draft.baseline" required><option disabled value="">Choose category</option><option v-for="o in options.baselineOptions" :key="o.id" :value="o.id">{{ o.label }}</option></select></div>
       <div><label for="design-interval">Interval between check-ins</label><select id="design-interval" v-model="draft.intervalBand" required><option disabled value="">Choose time band</option><option v-for="b in PLAN_INTERVALS" :key="b">{{ b }}</option></select></div>
       <label>Observation window (days)<input v-model.number="draft.durationDays" type="number" min="1" max="28" required /></label>
     </div>
     <label>Why does this question interest you? (Optional)<textarea v-model="draft.reason" maxlength="500" rows="3"></textarea></label>
     <p>Only future eligible pairs within the saved window count. While collecting, the plan review displays coverage rather than outcome directions. This is not a formal preregistration or controlled experiment.</p>
     <label class="research-consent"><input type="checkbox" v-model="draft.consent" /> I choose to save this observation plan locally. I can stop or delete it whenever I want.</label>
     <button class="primary" type="submit" :disabled="!draft.consent">Save observation plan</button>
     <p v-if="error||storageError" role="alert">{{ error || storageError }}</p>
   </form>
   <div class="research-alternative">
     <h2>My saved plans</h2>
     <p v-if="!reviews.length">No plans saved. This is fine; research is optional.</p>
     <article v-for="entry in reviews" :key="entry.plan.id" class="research-alternative">
       <span class="section-kicker">{{ entry.result?.state || 'Review unavailable' }}</span>
       <h3>{{ relationLabel(entry.plan.relationId) }}</h3>
       <p>{{ contextLabel(entry.plan.contextId) }} · {{ entry.plan.activity }} · {{ categoryLabel(entry.plan) }} · {{ entry.plan.intervalBand }}</p>
       <p>{{ time(entry.plan.createdAt) }} → {{ time(entry.plan.stoppedAt || entry.plan.endsAt) }}</p>
       <p v-if="entry.plan.reason">{{ entry.plan.reason }}</p>
       <p v-if="entry.error" role="alert">{{ entry.error }}</p>
       <template v-if="entry.result">
         <p>Recorded eligible pairs: {{ entry.result.coverage.low }} low exposure, {{ entry.result.coverage.high }} high exposure. No required target.</p>
         <template v-if="entry.result.descriptive">
           <p><b>Observed directions:</b> Low exposure — {{ entry.result.descriptive.low.lower }} lower, {{ entry.result.descriptive.low.same }} unchanged, {{ entry.result.descriptive.low.higher }} higher. High exposure — {{ entry.result.descriptive.high.lower }} lower, {{ entry.result.descriptive.high.same }} unchanged, {{ entry.result.descriptive.high.higher }} higher.</p>
           <p v-if="!entry.result.descriptive.contrastDisplayable">Insufficient coverage for the v10 pilot contrast ({{ PAIR_POLICY.minimumPerExposureForDisplay }} per group). No evidence for or against the hypothesis follows.</p>
           <p v-else>Descriptive only; hypothesis remains untested. No causal conclusion.</p>
         </template>
         <details><summary>Interpretive boundaries</summary><ul><li v-for="limit in entry.result.limitations" :key="limit">{{ limit }}</li></ul></details>
         <button v-if="entry.result.state==='collecting'" class="secondary" @click="emit('stop',entry.plan.id)">Stop plan</button>
       </template>
       <button class="text-button" @click="emit('delete',entry.plan.id)">Delete plan</button>
     </article>
     <p v-if="storageError" role="alert">{{ storageError }}</p>
     <button class="secondary" @click="refresh">Refresh coverage</button>
     <button class="secondary" @click="emit('observe')">Open momentary log →</button>
   </div>
   <button class="secondary" @click="exportDefinition">Export observation design method (no personal data)</button>
 </section>
</template>
<style scoped>
.observation-design label{display:block;font-weight:500}
.observation-design select,.observation-design input[type=number],.observation-design textarea{display:block;width:100%;margin:.3rem 0 1rem;padding:.65rem;color:inherit;background:transparent;border:1px solid currentColor;border-radius:.5rem;font:inherit}
.observation-design select option{background:Canvas;color:CanvasText}
.design-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:.5rem 1rem}
.observation-design button{margin:.35rem .45rem .35rem 0}
.observation-design details{margin:.75rem 0}
.observation-design .research-consent{display:flex;align-items:flex-start;gap:.6rem;font-weight:400}
</style>
