<script setup>
import {useActivityGuard} from '../experience/use-activity-guard.js'
import ActivityNotice from './ActivityNotice.vue'
import ActivityHeader from './ActivityHeader.vue'
import {computed,ref,onMounted,onBeforeUnmount,nextTick} from 'vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const emit=defineEmits(['cognition'])
const catalog=props.execute('learning.catalog')
const form=ref(catalog.forms[0]),method=ref('not_reported'),session=ref(null),answer=ref(''),error=ref(''),notice=ref(''),busy=ref(false),heading=ref(null),tick=ref(0)
useActivityGuard(()=>session.value?{kind:'task',label:'activity'}:null)
const history=computed(()=>{props.revision;tick.value;return props.execute('learning.history').records})
const links=ref(props.execute('cognition.pre-task-options')),linkEnabled=ref(false),momentId=ref(''),physiologyId=ref('')
const formCount=computed(()=>history.value.filter(r=>r.formId===form.value).length)
const conflict=computed(()=>{const m=links.value.moments.find(r=>r.id===momentId.value),p=links.value.physiology.find(r=>r.id===physiologyId.value);return !!(m&&p&&m.contextId!==p.contextId)})
const reportLabel=r=>new Date(r.recordedAt).toLocaleString()+' · '+r.contextId
let timer=null,alive=true
function refreshLinks(){links.value=props.execute('cognition.pre-task-options');momentId.value='';physiologyId.value=''}
function call(id,input){try{error.value='';return props.execute(id,input)}catch(e){error.value=e.message;return null}}
function present(result){if(!result)return;session.value=result;answer.value='';busy.value=true;nextTick(()=>{if(alive){heading.value?.focus();busy.value=false}})}
function start(id){
 notice.value=''
 const link=linkEnabled.value&&(momentId.value||physiologyId.value)?{version:links.value.version,momentId:momentId.value||null,physiologyId:physiologyId.value||null}:null
 const options={administration:{renderer:'vue-verbal-pairs-v1',responseMethod:method.value},confirmed:true,...(link?{preTaskLink:link}:{})}
 if(id&&!window.confirm('Start the first delayed retrieval? Once it starts, this material cannot be retested as an unseen first attempt, even if you leave.'))return
 const result=call(id?'learning.resume':'learning.start',id?{...options,id}:{...options,formId:form.value});
 if(result){linkEnabled.value=false;momentId.value='';physiologyId.value='';present(result)}
}
function action(type,response){
 if(busy.value||!session.value)return
 const result=call('learning.action',{sessionId:session.value.id,event:{token:session.value.token,type,...(type==='answer'?{response}:{})}})
 if(result)present(result)
}
function finish(){
 if(!session.value)return
 const result=call('learning.finish',{sessionId:session.value.id,consent:true})
 if(result){session.value=null;notice.value=result.status==='complete'?'Delayed retrieval saved locally.':'Acquisition saved locally. You can return for delayed retrieval when it becomes available.';linkEnabled.value=false;refreshLinks();tick.value++}
}
function cancel(){
 if(!session.value)return
 const result=call('learning.cancel',{sessionId:session.value.id,confirmed:true})
 if(result){session.value=null;notice.value='Unsaved answers discarded. A started delayed retrieval remains marked as exposed, not scored.';tick.value++}
}
function remove(id){if(window.confirm('Delete the saved learning record and both phases?'))call('learning.delete',{id,confirmed:true})}
const labels={complete:'Delayed retrieval completed',waiting:'Waiting for delay',available:'Ready for delayed retrieval',exposed_incomplete:'Delayed exposure incomplete — not scored or repeatable as a first attempt'}
onMounted(()=>{timer=setInterval(()=>tick.value++,15000)})
onBeforeUnmount(()=>{alive=false;clearInterval(timer);if(session.value)try{props.execute('learning.cancel',{sessionId:session.value.id,confirmed:true})}catch{}})
</script>
<template>
 <section class="workspace-view learning-task" aria-label="Associative learning and delayed retrieval">
  <ActivityHeader title="Remember word pairs" :active="!!session">Learn six English word pairs in three self-paced rounds. Return after at least five minutes to see what you recall and recognize. This is not a general memory test.</ActivityHeader>
  <section v-if="!session" class="dashboard-widget">
   <h2>Start or continue</h2><p>There is no speed bonus. Choose a form and report your planned input method; familiar forms may be easier. Language familiarity and spelling affect results.</p>
   <label for="learning-form">Word-pair form</label><select id="learning-form" v-model="form"><option v-for="f in catalog.forms" :key="f" :value="f">{{ f }}</option></select>
   <p v-if="formCount">This form has {{ formCount }} saved acquisition(s). Prior exposure may affect performance; forms are not difficulty-equated.</p>
   <label for="learning-method">Planned response method</label><select id="learning-method" v-model="method"><option v-for="m in catalog.inputMethods" :key="m" :value="m">{{ m.replaceAll('_',' ') }}</option></select>
   <details class="research-alternative"><summary>Optional pre-task context for the next phase<span v-if="linkEnabled&&(momentId||physiologyId)"> · selected</span></summary><p>Optional reports from the last {{ links.windowMinutes }} minutes. Choose separately for each phase; links are saved with its result.</p><label><input type="checkbox" v-model="linkEnabled" @change="refreshLinks"> Link existing observations</label><template v-if="linkEnabled"><button class="secondary" @click="refreshLinks">Refresh reports</button><label for="learning-moment">Momentary report</label><select id="learning-moment" v-model="momentId"><option value="">Do not link</option><option v-for="r in links.moments" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select><label for="learning-physiology">Physiological report</label><select id="learning-physiology" v-model="physiologyId"><option value="">Do not link</option><option v-for="r in links.physiology" :key="r.id" :value="r.id">{{ reportLabel(r) }}</option></select><p v-if="conflict">Choose reports from the same setting or link only one.</p></template></details>
   <p class="widget-meta">Starting does not save answers. Choose Save at the end, or discard the attempt.</p><button class="primary" :disabled="linkEnabled&&conflict" @click="start()">Start acquisition</button><button class="secondary" @click="emit('cognition')">Cognitive processes</button>
  </section>
  <section v-else class="dashboard-widget learning-stage">
   <p class="widget-meta" role="status"><template v-if="['study','acquisition','feedback'].includes(session.phase)">Round {{session.round}} / {{session.totalRounds}}</template><template v-if="['acquisition','delayed-recall','recognition'].includes(session.phase)"> · Item {{session.item}} / {{session.totalItems}}</template></p>
   <template v-if="session.phase==='study'"><h2 ref="heading" tabindex="-1">Study the associations</h2><p>Read the pairs and try to remember which words belong together. Continue when ready.</p><div class="learning-pairs"><div v-for="p in session.pairs" :key="p.cue"><strong>{{p.cue}}</strong><span>↔</span><strong>{{p.target}}</strong></div></div><button class="primary" :disabled="busy" @click="action('next')">Begin recall</button></template>
   <template v-else-if="session.phase==='acquisition'||session.phase==='delayed-recall'"><h2 ref="heading" tabindex="-1">{{session.phase==='acquisition'?'Recall the matching word':'Delayed cued recall'}}</h2><p>Type the word associated with the cue. Choose Not sure instead of guessing if you prefer.</p><p class="learning-cue">{{session.cue}}</p><form @submit.prevent="action('answer',answer)"><label for="learning-answer">Matching word</label><input id="learning-answer" v-model="answer" maxlength="100" autocomplete="off" autocapitalize="none" autocorrect="off" :spellcheck="false"><div><button type="submit" class="primary" :disabled="busy||!answer.trim()">Submit</button><button type="button" class="secondary" :disabled="busy" @click="action('answer',null)">Not sure</button></div></form></template>
   <template v-else-if="session.phase==='feedback'"><h2 ref="heading" tabindex="-1">The association</h2><div class="learning-pairs"><div><strong>{{session.cue}}</strong><span>↔</span><strong>{{session.target}}</strong></div></div><button class="primary" :disabled="busy" @click="action('next')">Continue</button></template>
   <template v-else-if="session.phase==='recognition'"><h2 ref="heading" tabindex="-1">Recognize the matching word</h2><p class="learning-cue">{{session.cue}}</p><fieldset><legend>Select the word paired with this cue</legend><label v-for="c in session.choices" :key="c"><input type="radio" v-model="answer" :value="c"> {{c}}</label></fieldset><button class="primary" :disabled="busy||!answer" @click="action('answer',answer)">Submit</button><button class="secondary" :disabled="busy" @click="action('answer',null)">Not sure</button></template>
   <template v-else-if="session.phase==='acquired'"><h2 ref="heading" tabindex="-1">Acquisition complete</h2><p v-for="r in session.summary.rounds" :key="r.round">Round {{r.round}}: {{r.correct}} / {{r.total}} correct · {{r.omitted}} omitted</p><p>Save the original word material and responses locally to return later. Waiting longer is allowed; the actual interval is retained. No profile scores change.</p><button class="primary" @click="finish">Save acquisition</button></template>
   <template v-else><h2 ref="heading" tabindex="-1">Delayed retrieval complete</h2><p>Recall and recognition will be summarized separately after saving. No combined score is created.</p><button class="primary" @click="finish">Save delayed retrieval</button></template>
   <button class="text-button" @click="cancel">Discard unsaved answers</button>
  </section>
  <ActivityNotice :error="error" :message="notice" :saved="notice.startsWith('Acquisition saved locally.')||notice==='Delayed retrieval saved locally.'" />
  <section v-if="!session" class="dashboard-widget"><h2>Saved learning sessions</h2><p v-if="!history.length">No saved sessions.</p><article class="widget-entry" v-for="r in history" :key="r.id"><h3>{{new Date(r.acquiredAt).toLocaleString()}} · {{r.formId}}</h3><p>{{labels[r.status]}}</p><p>Acquisition: {{r.summary.rounds.map(x=>x.correct+'/'+x.total).join(' → ')}}</p><template v-if="r.summary.delayed"><p>Recorded interval: {{Math.round(r.summary.delayed.intervalMs/60000)}} min · recall {{r.summary.delayed.recall.correct}}/{{r.summary.delayed.recall.total}} · recognition {{r.summary.delayed.recognition.correct}}/{{r.summary.delayed.recognition.total}}</p></template><template v-else-if="r.status==='waiting'"><p>Available from {{new Date(r.availableAt).toLocaleString()}}.</p></template><button v-if="r.status==='available'" class="primary" :disabled="linkEnabled&&conflict" @click="start(r.id)">Begin delayed retrieval</button><button class="text-button" @click="remove(r.id)">Delete result</button></article></section>
  <details v-if="!session" class="participant-disclosure"><summary>Interpretive boundaries</summary><ul><li v-for="l in catalog.limitations" :key="l">{{l}}</li></ul></details>
 </section>
</template>
<style scoped>
.learning-pairs{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:.75rem;margin:1rem 0}
.learning-pairs div{display:flex;justify-content:center;align-items:center;gap:.65rem;flex-wrap:wrap;padding:1rem;border:1px solid currentColor;border-radius:.75rem}
.learning-cue{font-size:clamp(1.5rem,5vw,2.4rem);font-weight:600;margin:1rem 0}
.learning-stage fieldset{display:grid;gap:.6rem;min-width:0}
.learning-stage fieldset label{display:block}
.learning-stage form input{max-width:100%}
</style>
