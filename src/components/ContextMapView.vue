<script setup>
import {computed} from 'vue'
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
        <div class="page-intro context-page-head"><div><p class="eyebrow">Your context layer</p><h1>You contain<br><em>different worlds.</em></h1><p>Variation is not inconsistency. It shows which qualities become available, required or costly around different people and situations.</p></div><button class="secondary" @click="go('context-setup')">Edit context setup</button></div>
        <div class="journey-guide" :class="{needsSetup:!contextSetupCompleted}">
          <div class="journey-progress"><span :class="{done:contextSetupCompleted}"><i>{{ contextSetupCompleted ? '✓' : '1' }}</i><b>Describe your worlds</b><small>{{ contextSetupCompleted ? 'Complete' : 'Recommended first step' }}</small></span><span :class="{done:contextProgress.completed>0}"><i>{{ contextProgress.completed ? '✓' : '2' }}</i><b>Measure each context</b><small>{{ contextProgress.completed }} of {{ contextProgress.total }} complete</small></span><span :class="{done:contextProgress.completed>=2}"><i>{{ contextProgress.completed>=2 ? '✓' : '3' }}</i><b>Compare patterns</b><small>Useful after two contexts</small></span></div>
          <div class="journey-meter"><i :style="{width: contextSetupCompleted ? `${20 + contextProgress.percentage * .8}%` : '4%'}"></i></div>
          <div v-if="!contextSetupCompleted" class="journey-next"><div><span>Recommended now</span><h2>Describe your worlds before answering context questions.</h2><p>This determines which settings apply and gives the questions realistic details without collecting identifying information.</p></div><button class="primary" @click="go('context-setup')">Describe my worlds →</button></div>
          <div v-else-if="!activeProfile?.completed" class="journey-next"><div><span>Recommended first assessment</span><h2>Create the general-self reference map.</h2><p>This gives every later context a consistent baseline. After completion, the first applicable world will be suggested automatically.</p></div><button class="primary" @click="beginAssessment">Measure general self →</button></div>
          <div v-else-if="nextContext" class="journey-next"><div><span>{{ lastCompletedContextId ? `${contexts.find(c=>c.id===lastCompletedContextId)?.label} complete · next step` : 'Recommended next assessment' }}</span><h2>Continue with {{ nextContext.label.toLowerCase() }}.</h2><p>{{ nextContext.description }} · Twelve recognisable situations, approximately four minutes.</p></div><button class="primary" @click="startContextAssessment(nextContext.id)">Start {{ nextContext.label.toLowerCase() }} →</button></div>
          <div v-else class="journey-next complete"><div><span>Context set complete</span><h2>All applicable worlds have been measured.</h2><p>You can now compare shapes, revisit a context, or add short check-ins over time.</p></div><button class="secondary" @click="openResearchCheckin">Add a check-in</button></div>
        </div>
        <div v-if="measuredContexts.length" class="baseline-panel">
          <div class="baseline-summary"><span class="section-kicker">Across-context baseline</span><h2>Your measured-worlds reference</h2><p>A weighted average of completed context assessments. It describes reported expression across measured settings; General self remains your separately measured self-perception.</p><div class="baseline-facts"><span><b>{{ measuredContexts.length }}</b> measured context{{ measuredContexts.length===1?'':'s' }}</span><span v-if="hasGeneralEvidence"><b>{{ baselineMeanGap }}</b> average points from General self</span><span v-if="widestContextRange"><b>{{ widestContextRange.range }}</b> widest range · {{ widestContextRange.stat.label }}</span></div></div>
          <div class="baseline-weights"><span>How representative is each context of ordinary life?</span><label v-for="context in measuredContexts" :key="context.id"><b>{{ context.label }}</b><select :value="contextWeights[context.id] || 1" @change="setContextWeight(context.id,$event.target.value)"><option :value="1">Occasional</option><option :value="2">Sometimes</option><option :value="3">Often</option><option :value="4">Most days</option></select></label><small>Weights change the baseline, never the original context scores. With one measured context, the baseline equals that context.</small></div>
        </div>
        <div class="context-picker" role="group" aria-label="Select context">
          <button v-for="context in availableContexts.filter(c=>c.id!=='self')" :key="context.id" :aria-pressed="compareContext===context.id" :class="{active:compareContext===context.id}" @click="compareContext=context.id"><span>{{ context.icon }}</span><b>{{ context.label }}</b><small>{{ isContextComplete(context.id) ? '✓ Measured' : contextScores[context.id] ? 'Update needed' : 'Not measured yet' }}</small></button>
        </div>
        <div v-if="!contextMeasured" class="measure-context-callout"><div><span class="section-kicker">Illustrative estimate</span><h2>{{ compared.label }} has not been questioned yet.</h2><p>The preview currently uses a clearly marked example offset. Complete twelve tailored scenarios to replace it with this profile’s answers.</p></div><button class="primary" @click="startContextAssessment(compareContext)">Measure {{ compared.label.toLowerCase() }} →</button></div>
        <div v-else class="measured-context-bar"><span>✓ Based on 12 context-specific scenarios</span><button @click="startContextAssessment(compareContext)">Retake this context</button></div>
        <div class="context-radar-panel">
          <div><span class="section-kicker">Contrasting shapes</span><h2>General self and {{ compared.label.toLowerCase() }}</h2><p>The outline makes stable areas and context-dependent expression visible at once.</p><div class="radar-legend"><span><i class="base"></i>General self</span><span v-if="measuredContexts.length"><i class="baseline"></i>Across-context</span><span><i></i>{{ compared.label }}</span></div></div>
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
        <div class="context-actions"><button class="primary" @click="openResearchCheckin">Add a one-minute check-in</button><p>Repeated check-ins can later estimate within-person variability with less reliance on broad retrospective memory.</p></div>

        <div class="followup-section"><div class="followup-heading"><span class="section-kicker">Future optional modules</span><h2>Areas worth exploring—not conclusions.</h2><p>These indicators only decide which follow-up questionnaires might be relevant. They must never be presented as diagnoses, intelligence estimates or clinical probabilities.</p></div><div class="indicator-grid"><article v-for="indicator in followUpIndicators" :key="indicator.id" :class="{active:hasGeneralEvidence && indicator.active}"><span>{{ hasGeneralEvidence && indicator.active ? 'Exploratory prompt' : 'Available later' }}</span><h3>{{ indicator.title }}</h3><b>{{ indicator.signal }}</b><p>{{ indicator.detail }}</p><button disabled>Follow-up questionnaire · planned</button></article></div></div>
      </section>
</template>
