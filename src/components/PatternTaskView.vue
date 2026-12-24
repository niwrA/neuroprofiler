<script setup>
import {useActivityGuard} from '../experience/use-activity-guard.js'
import ActivityNotice from './ActivityNotice.vue'
import ActivityHeader from './ActivityHeader.vue'
import {computed,ref,onMounted,onBeforeUnmount,nextTick} from 'vue'
import PatternPair from './PatternPair.vue'
import PatternTransferLab from './PatternTransferLab.vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const emit=defineEmits(['cognition'])
const labOpen=ref(false),labTrigger=ref(null)
function closeLab(){labOpen.value=false;nextTick(()=>labTrigger.value?.focus())}
const catalog=props.execute('pattern.catalog'),history=computed(()=>{props.revision;return props.execute('pattern.history').records})
const method=ref('not_reported'),effort=ref('not_reported'),session=ref(null),selected=ref(''),error=ref(''),notice=ref(''),heading=ref(null),ready=ref(false)
useActivityGuard(()=>session.value?{kind:'task',label:'activity'}:null)
const links=ref(props.execute('cognition.pre-task-options')),linkEnabled=ref(false),momentId=ref(''),physiologyId=ref('')
const conflict=computed(()=>{const m=links.value.moments.find(r=>r.id===momentId.value),p=links.value.physiology.find(r=>r.id===physiologyId.value);return !!(m&&p&&m.contextId!==p.contextId)})
const choices=computed(()=>session.value?.phase==='identify'?[...catalog.rules,{id:'uncertain',label:'Not sure'}]:[{id:'match',label:'Matches the rule'},{id:'nonmatch',label:'Does not match the rule'},{id:'uncertain',label:'Not sure'}])
const reportLabel=r=>new Date(r.recordedAt).toLocaleString()+' · '+r.contextId
const ruleLabel=id=>catalog.rules.find(r=>r.id===id)?.label||id
let onset=null,alive=true,generation=0
function refreshLinks(){links.value=props.execute('cognition.pre-task-options');momentId.value='';physiologyId.value=''}
function call(id,input){try{error.value='';return props.execute(id,input)}catch(e){error.value=e.message;return null}}
function present(result){
 if(!result)return
 session.value=result;selected.value='';ready.value=false;onset=null;const g=++generation
 nextTick(()=>{if(!alive||g!==generation)return;heading.value?.focus();onset=performance.now();ready.value=true})
}
function start(){
 notice.value='';effort.value='not_reported'
 const link=linkEnabled.value&&(momentId.value||physiologyId.value)?{version:links.value.version,momentId:momentId.value||null,physiologyId:physiologyId.value||null}:null
 const result=call('pattern.start',{administration:{renderer:'vue-feature-rule-v1',responseMethod:method.value},confirmed:true,...(link?{preTaskLink:link}:{})});
 if(result){linkEnabled.value=false;momentId.value='';physiologyId.value='';present(result)}
}
function answer(){
 if(!ready.value||!selected.value||onset===null||!session.value)return
 const current=session.value;ready.value=false
 const result=call('pattern.answer',{sessionId:current.id,token:current.token,response:selected.value,elapsedMs:performance.now()-onset})
 if(result)present(result);else ready.value=true
}
function next(){if(!ready.value||!session.value)return;present(call('pattern.next',{sessionId:session.value.id,token:session.value.token}))}
function finish(){
 const result=call('pattern.finish',{sessionId:session.value.id,effort:effort.value,consent:true})
 if(result){session.value=null;notice.value='Pattern task saved locally.';linkEnabled.value=false;refreshLinks()}
}
function discard(message='Unsaved task discarded.'){
 if(session.value){const result=call('pattern.cancel',{sessionId:session.value.id,confirmed:true});if(!result)return}
 generation++;session.value=null;ready.value=false;onset=null;notice.value=message
}
function interrupt(){if(session.value&&['identify','apply'].includes(session.value.phase))discard('Task interrupted because the page became inactive. No result saved.')}
function visibility(){if(document.hidden)interrupt()}
function remove(id){if(window.confirm('Delete this saved pattern task?'))call('pattern.delete',{id,confirmed:true})}
onMounted(()=>{window.addEventListener('blur',interrupt);document.addEventListener('visibilitychange',visibility)})
onBeforeUnmount(()=>{alive=false;generation++;window.removeEventListener('blur',interrupt);document.removeEventListener('visibilitychange',visibility);if(session.value)try{props.execute('pattern.cancel',{sessionId:session.value.id,confirmed:true})}catch{}})
</script>
<template>
 <PatternTransferLab v-if="labOpen" :execute="execute" @done="closeLab" />
 <section v-else class="workspace-view pattern-task" aria-label="Pattern recognition task">
  <ActivityHeader title="Recognize a rule, apply it" :active="!!session">Find a rule in the examples, then use the rule with new examples. Finding and applying a rule are scored separately; this is not a general reasoning test.</ActivityHeader>
  <p v-if="!session"><button ref="labTrigger" class="secondary" @click="labOpen=true">Open Pattern Rule Lab</button></p>
  <section v-if="!session" class="dashboard-widget">
   <h2>How it works</h2><p>Two blocks. Each starts with four labelled example pairs, followed by a choice among four possible rules. Then the actual rule is shown and you classify six new pairs. There is no time limit or bonus for speed. Choose Not sure when appropriate.</p><PatternPair :pair="{left:{shape:'circle',quantity:2},right:{shape:'square',quantity:2}}" /><p>Each side has a shape and a quantity; for example, these sides have the same quantity but different shapes. Text labels are part of the task.</p>
   <label for="pattern-method">Planned response method</label><select id="pattern-method" v-model="method"><option v-for="m in catalog.inputMethods" :key="m" :value="m">{{ m.replaceAll('_',' ') }}</option></select>
   <details class="research-alternative"><summary>Optional pre-task physiological context<span v-if="linkEnabled&&(momentId||physiologyId)"> · selected</span></summary><p>Optional links to reports from the last {{ links.windowMinutes }} minutes. Nothing is selected by default; links are saved with the result.</p><label><input type="checkbox" v-model="linkEnabled" @change="refreshLinks" /> Link existing observations</label><template v-if="linkEnabled"><button class="secondary" @click="refreshLinks">Refresh available observations</button><label for="pattern-moment">Earlier momentary check-in</label><select id="pattern-moment" v-model="momentId"><option value="">Do not link</option><option v-for="r in links.moments" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select><label for="pattern-physiology">Earlier physiological observation</label><select id="pattern-physiology" v-model="physiologyId"><option value="">Do not link</option><option v-for="r in links.physiology" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select><p v-if="conflict">Choose reports from the same setting or link only one.</p></template></details>
   <p class="widget-meta">Starting does not save answers. Choose Save at the end, or discard the attempt.</p><button class="primary" :disabled="linkEnabled&&conflict" @click="start">Start pattern task</button><button class="secondary" @click="emit('cognition')">Learn about thinking activities</button>
  </section>
  <section v-else class="dashboard-widget pattern-stage" :data-pattern-phase="session.phase">
   <p role="status" class="widget-meta">Block {{ session.block }} of {{ session.totalBlocks }}<template v-if="session.phase==='apply'"> · Application {{ session.item }} of {{ session.totalItems }}</template></p>
   <template v-if="session.phase==='identify'">
    <h2 ref="heading" tabindex="-1">Which rule fits the examples?</h2><p>Consider all four labelled pairs before choosing.</p>
    <div class="pattern-examples"><article v-for="(e,i) in session.examples" :key="i" class="pattern-example"><span class="pattern-tag" :data-match="e.match">{{ e.match?'Matches':'Does not match' }}</span><PatternPair :pair="e.pair" /></article></div>
   </template>
   <template v-else-if="session.phase==='instruction'"><h2 ref="heading" tabindex="-1">The rule is: {{ session.rule.label }}</h2><p>Now use this stated rule to classify new examples. The next combinations use different shapes and quantities. Accuracy here is not a measure of discovering the rule independently.</p><button class="primary" :disabled="!ready" @click="next">Start application</button></template>
   <template v-else-if="session.phase==='apply'"><h2 ref="heading" tabindex="-1">Does this pair match?</h2><p class="pattern-current-rule">Rule: <b>{{ session.rule.label }}</b></p><PatternPair :pair="session.pair" /></template>
   <template v-else-if="session.phase==='between'"><h2 ref="heading" tabindex="-1">First block complete</h2><p>There is no feedback on application correctness until the task ends. Continue when ready.</p><button class="primary" :disabled="!ready" @click="next">Start next block</button></template>
   <template v-else><h2 ref="heading" tabindex="-1">Observed pattern performance</h2><p>Rule identification: {{ session.summary.identification.correct }}/{{ session.summary.identification.total }} correct · {{ session.summary.identification.uncertain }} unsure</p><p>Instructed application: {{ session.summary.application.correct }}/{{ session.summary.application.total }} correct · {{ session.summary.application.uncertain }} unsure</p><article v-for="b in session.summary.blocks" :key="b.ruleId" class="widget-entry"><h3>{{ ruleLabel(b.ruleId) }}</h3><p>Identification: {{ b.identified?'Correct':b.identificationResponse==='uncertain'?'Not sure':'Incorrect' }} · {{ (b.identificationMs/1000).toFixed(1) }} s</p><p>Application: {{ b.applicationCorrect }}/{{ b.applicationTotal }} correct</p></article><label for="pattern-effort">Reported effort (optional)</label><select id="pattern-effort" v-model="effort"><option v-for="e in catalog.effortOptions" :key="e" :value="e">{{ e.replaceAll('_',' ') }}</option></select><p>Saving stores the original examples, responses and elapsed durations locally. No profile score is changed.</p><button class="primary" @click="finish">Save pattern result</button></template>
   <form v-if="['identify','apply'].includes(session.phase)" @submit.prevent="answer" class="pattern-answer"><fieldset><legend>Choose an answer</legend><label v-for="c in choices" :key="c.id" :class="{selected:selected===c.id}"><input type="radio" name="pattern-answer" v-model="selected" :value="c.id" /> {{ c.label }}</label></fieldset><button type="submit" class="primary" :disabled="!ready||!selected">Submit answer</button></form>
   <button class="text-button" @click="discard()">Discard attempt</button>
  </section>
  <ActivityNotice :error="error" :message="notice" :saved="notice==='Pattern task saved locally.'" />
  <section v-if="!session" class="dashboard-widget"><h2>Saved pattern attempts</h2><p v-if="!history.length">No saved pattern attempts.</p><article v-for="r in history" :key="r.id" class="widget-entry"><h3>{{ new Date(r.recordedAt).toLocaleString() }}</h3><p>{{ r.summary.blocks.map(b=>ruleLabel(b.ruleId)).join(' → ') }} · {{ r.administration.responseMethod }}</p><p>Identification {{ r.summary.identification.correct }}/{{ r.summary.identification.total }} · instructed application {{ r.summary.application.correct }}/{{ r.summary.application.total }} · effort: {{ r.effort.replaceAll('_',' ') }}</p><button class="text-button" @click="remove(r.id)">Delete result</button></article></section>
  <details v-if="!session" class="participant-disclosure"><summary>Interpretive boundaries</summary><ul><li v-for="l in catalog.limitations" :key="l">{{ l }}</li></ul></details>
 </section>
</template>
