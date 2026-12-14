<script setup>
import {computed} from 'vue'
import ParticipantSectionNav from './ParticipantSectionNav.vue'
import {stats,contexts} from '../data.js'
import {radarStats,polarPoint,radarPolygon as polygon} from '../experience/radar-geometry.js'
const props=defineProps({projection:{type:Object,required:true},activeProfile:Object,contextSetupCompleted:Boolean,contextWeights:Object,contextScores:Object,compareContext:String,lastCompletedContextId:String})
const emit=defineEmits(['navigate','assess','assess-context','checkin','weight','update:compareContext'])
const compareContext=computed({get:()=>props.compareContext,set:v=>emit('update:compareContext',v)})
const compared=computed(()=>contexts.find(c=>c.id===compareContext.value))
const scores=computed(()=>props.projection.values.self)
const availableContexts=computed(()=>props.projection.availableContexts)
const contextProgress=computed(()=>props.projection.contextProgress)
const nextContext=computed(()=>props.projection.nextContext)
const measuredContexts=computed(()=>props.projection.measuredContexts)
const baselineMeanGap=computed(()=>props.projection.baselineMeanGap)
const widestContextRange=computed(()=>props.projection.widestContextRange)
const contextMeasured=computed(()=>props.projection.contextMeasured)
const obviousDifferences=computed(()=>props.projection.measuredDifferences.filter(item=>Math.abs(item.delta)>=14).slice(0,5))
const clearSimilarities=computed(()=>props.projection.measuredDifferences.filter(item=>Math.abs(item.delta)<=5).slice(0,5))
const followUpIndicators=computed(()=>props.projection.followUpIndicators)
const hasGeneralEvidence=computed(()=>props.projection.hasGeneralEvidence)
const contextualScore=(id,c)=>props.projection.values[c]?.[id]
const isContextComplete=id=>Boolean(props.projection.completeContexts[id])
const settingChoices=computed(()=>availableContexts.value.filter(c=>c.id!=='self').map(c=>({id:c.id,label:c.label+(isContextComplete(c.id)?' · answered':'')})))
const radarPolygon=(c,f=null)=>polygon(props.projection.values[c],f)
const baselineRadarPolygon=()=>polygon(Object.fromEntries(stats.map(s=>[s.id,props.projection.baselines[s.id]??scores.value[s.id]])))
const go=id=>emit('navigate',id)
const beginAssessment=()=>emit('assess')
const startContextAssessment=id=>emit('assess-context',id)
const openResearchCheckin=()=>emit('checkin',compareContext.value)
const setContextWeight=(id,v)=>emit('weight',id,v)

</script>
<template>
<section class="worlds-view">
        <div class="page-intro context-page-head"><div><h1>Everyday settings</h1><p>Explore how your answers differ at work, at home or with other people.</p></div><button class="secondary" @click="go('context-setup')">Edit my settings</button></div>
        <section class="context-next-step" aria-label="Suggested next step">
          <div v-if="!contextSetupCompleted"><div><h2>Choose the settings that apply to you</h2><p>No names or addresses are needed.</p></div><button class="primary" @click="go('context-setup')">Choose settings</button></div>
          <div v-else-if="!activeProfile?.completed"><div><h2>Answer the general questions first</h2><p>These answers provide a reference for comparing settings. You can do this whenever you like.</p></div><button class="primary" @click="beginAssessment">Start general questions</button></div>
          <div v-else-if="nextContext"><div><h2>Explore {{ nextContext.label.toLowerCase() }}</h2><p>12 questions about this setting. You can choose a different setting below.</p></div><button class="primary" @click="startContextAssessment(nextContext.id)">Start questions</button></div>
          <div v-else><div><h2>Review your answers</h2><p>Compare settings or record how you feel today.</p></div><button class="secondary" @click="openResearchCheckin">Check in</button></div>
          <details class="context-coverage"><summary>Questionnaires answered: {{contextProgress.completed}} of {{contextProgress.total}} settings</summary><p>{{contextSetupCompleted?'Settings chosen.':'Settings not yet chosen.'}} {{activeProfile?.completed?'General questions answered.':'General questions not yet answered.'}} Completing every setting is optional.</p></details>
        </section>
        <details v-if="measuredContexts.length" class="participant-disclosure"><summary>Combined answers across settings</summary><div class="baseline-panel">
          <div class="baseline-summary"><h2>Average across answered settings</h2><p>This average uses the completed setting questionnaires and the frequency weights below. Your general answers remain separate.</p><div class="baseline-facts"><span><b>{{ measuredContexts.length }}</b> measured context{{ measuredContexts.length===1?'':'s' }}</span><span v-if="hasGeneralEvidence"><b>{{ baselineMeanGap }}</b> average points from General self</span><span v-if="widestContextRange"><b>{{ widestContextRange.range }}</b> widest range · {{ widestContextRange.stat.label }}</span></div></div>
          <div class="baseline-weights"><span>How representative is each context of ordinary life?</span><label v-for="context in measuredContexts" :key="context.id"><b>{{ context.label }}</b><select :value="contextWeights[context.id] || 1" @change="setContextWeight(context.id,$event.target.value)"><option :value="1">Occasional</option><option :value="2">Sometimes</option><option :value="3">Often</option><option :value="4">Most days</option></select></label><small>Weights change the baseline, never the original context scores. With one measured context, the baseline equals that context.</small></div>
        </div>
        </details>
        <h2 class="compact-section-heading">Choose a setting</h2>
        <ParticipantSectionNav :items="settingChoices" v-model="compareContext" label="Select context" />
        <div v-if="!contextMeasured" class="measure-context-callout"><div><h2>No answers for {{ compared.label.toLowerCase() }} yet</h2><p>Answer 12 questions to compare this setting with your general answers. Until then, the comparison contains examples, not personal findings.</p></div><button class="primary" @click="startContextAssessment(compareContext)">Answer questions</button></div>
        <div v-else class="measured-context-bar"><span>✓ Based on 12 context-specific scenarios</span><button @click="startContextAssessment(compareContext)">Answer again</button></div>
        <details :key="compareContext" :open="contextMeasured&&hasGeneralEvidence" class="participant-disclosure context-comparison-details"><summary>{{contextMeasured&&hasGeneralEvidence?'Compare answers':'Preview an example comparison'}}</summary><p v-if="!contextMeasured||!hasGeneralEvidence" class="assessment-note">Example values are included because answers are missing. This is not a personal result.</p><div class="context-radar-panel">
          <div><h2>General answers and {{ compared.label.toLowerCase() }}</h2><p>Compare the questionnaire values. A similar value does not establish that an ability or experience is stable.</p><div class="radar-legend"><span><i class="base"></i>General self</span><span v-if="measuredContexts.length"><i class="baseline"></i>Across-context</span><span><i></i>{{ compared.label }}</span></div></div>
          <div class="radar-wrap"><svg viewBox="0 0 320 320" role="img" :aria-label="`General profile contrasted with ${compared.label}`"><polygon v-for="level in [.25,.5,.75,1]" :key="level" :points="radarPolygon('self', level)" class="radar-gridline"/><line v-for="(_, index) in radarStats" :key="index" x1="160" y1="160" :x2="polarPoint(index, radarStats.length, 123).x" :y2="polarPoint(index, radarStats.length, 123).y" class="radar-axis"/><polygon :points="radarPolygon('self')" class="radar-shape radar-base"/><polygon v-if="measuredContexts.length" :points="baselineRadarPolygon()" class="radar-shape radar-baseline"/><polygon :points="radarPolygon(compareContext)" class="radar-shape radar-current"/><text v-for="(stat,index) in radarStats" :key="stat.id" :x="polarPoint(index, radarStats.length, 145).x" :y="polarPoint(index, radarStats.length, 145).y" :text-anchor="polarPoint(index, radarStats.length, 145).x < 145 ? 'end' : polarPoint(index, radarStats.length, 145).x > 175 ? 'start' : 'middle'" dominant-baseline="middle" class="radar-label">{{ stat.label }}</text></svg></div>
        </div>
        <div class="world-comparison">
          <div class="comparison-head"><div><span>Comparing</span><h2>General self <i>with</i> {{ compared.label }}</h2></div><div class="legend"><span><i class="general"></i>General</span><span><i class="contextual"></i>{{ compared.label }}</span></div></div>
          <div class="comparison-list">
            <div v-for="stat in stats.filter(s => s.group !== 'fit').slice(0,18)" :key="stat.id" class="comparison-item">
              <div class="comparison-name"><b>{{ stat.label }}</b><small>{{ stat.technical }}</small><small>{{ projection.evidence.self[stat.id].measured&&projection.evidence[compareContext][stat.id].measured?'Both reported':'Includes illustrative values' }}</small></div>
              <div class="dual-track"><i class="general" :style="{width:scores[stat.id]+'%'}"></i><i class="contextual" :style="{width:contextualScore(stat.id, compareContext)+'%'}"></i></div>
              <div class="comparison-values"><span>{{ scores[stat.id] }}</span><b :class="{up:contextualScore(stat.id,compareContext)>scores[stat.id],down:contextualScore(stat.id,compareContext)<scores[stat.id]}">{{ contextualScore(stat.id, compareContext) }} <small>{{ contextualScore(stat.id,compareContext)-scores[stat.id] > 0 ? '+' : '' }}{{ contextualScore(stat.id,compareContext)-scores[stat.id] }}</small></b></div>
            </div>
          </div>
        </div>
        <p v-if="!contextMeasured || !hasGeneralEvidence" class="assessment-note">These shapes include illustrative values. Differences and similarities are not personal findings until both relevant reports are available.</p>
        <div v-else class="context-findings">
          <article><span class="section-kicker">Most visible differences</span><h2>What changes here</h2><div v-if="obviousDifferences.length" class="finding-list"><p v-for="item in obviousDifferences" :key="item.stat.id"><b>{{ item.stat.label }} <i>{{ item.delta > 0 ? '+' : '' }}{{ item.delta }}</i></b><span>{{ item.meaning }}</span></p></div><p v-else class="quiet-finding">No difference among dimensions with both reports crosses the current 14-point highlight threshold. This is a descriptive threshold, not evidence of stability.</p></article>
          <article><span class="section-kicker">Closest matches</span><h2>What stays similar</h2><div class="similarity-list"><p v-for="item in clearSimilarities" :key="item.stat.id"><b>{{ item.stat.label }}</b><span>{{ Math.abs(item.delta) }} point{{ Math.abs(item.delta)===1?'':'s' }} apart</span></p></div><small>Similarity means the two estimates are within five points. It does not imply the experience or energy cost is identical.</small></article>
        </div>
        </details>
        <div class="context-actions"><button class="primary" @click="openResearchCheckin">Add a one-minute check-in</button><p>Record how you feel in this setting right now.</p></div>

        <details class="participant-disclosure followup-section"><summary>Possible future questions</summary><div class="followup-heading"><h2>Topics to explore</h2><p>These indicators only decide which follow-up questionnaires might be relevant. They must never be presented as diagnoses, intelligence estimates or clinical probabilities.</p></div><div class="indicator-grid"><article v-for="indicator in followUpIndicators" :key="indicator.id" :class="{active:hasGeneralEvidence && indicator.active}"><span>{{ hasGeneralEvidence && indicator.active ? 'Exploratory prompt' : 'Available later' }}</span><h3>{{ indicator.title }}</h3><b>{{ indicator.signal }}</b><p>{{ indicator.detail }}</p><button disabled>Follow-up questionnaire · planned</button></article></div></details>
      </section>
</template>
