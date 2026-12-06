<script setup>
import {computed,ref} from 'vue'
import {stats} from '../data.js'
const props=defineProps({projection:{type:Object,required:true},completed:Boolean,questions:Array,inspection:Object,questionId:String})
const emit=defineEmits(['navigate','assess','assess-context','research','update:questionId'])
const activeProfile=computed(()=>({completed:props.completed}))
const measuredContexts=computed(()=>props.projection.measuredContexts)
const nextContext=computed(()=>props.projection.nextContext)
const interpretationFilter=ref('all')
const visibleInterpretationPatterns=computed(()=>props.projection.interpretationPatterns.filter(p=>interpretationFilter.value!=='context'||p.evidence.confidence==='context'||p.extremes))
const resultScore=id=>props.projection.resultScores[id]??null
const researchQuestions=computed(()=>props.questions)
const researchQuestionId=computed({get:()=>props.questionId,set:id=>emit('update:questionId',id)})
const researchInspection=computed(()=>props.inspection)
const go=id=>emit('navigate',id)
const startJourney=()=>emit('assess')
const startContextAssessment=id=>emit('assess-context',id)
const openResearch=mode=>emit('research',mode)

</script>
<template>
<section class="patterns-view">
        <div class="patterns-hero"><div><p class="eyebrow">Interpretation layer</p><h1>Understand your<br><em>reported patterns.</em></h1><p>Each pattern combines several results and shows both sides of the same tendency. These are hypotheses to test against experience—not verdicts, diagnoses or predictions of success.</p></div><div class="interpretation-status"><span>Evidence currently available</span><b>{{ activeProfile?.completed ? 'General self' : 'No completed general map' }}</b><b>{{ measuredContexts.length }} measured context{{ measuredContexts.length===1?'':'s' }}</b><small>{{ measuredContexts.length >= 2 ? 'Multiple reported contexts are available; interpretation remains exploratory.' : 'Complete two or more contexts to explore reported differences.' }}</small></div></div>

        <div v-if="!activeProfile?.completed && !measuredContexts.length" class="patterns-empty"><span>Start with evidence</span><h2>Complete the guided mapping before interpreting results.</h2><p>Strengths and challenges should not be inferred from the example scores shown in an unfinished profile.</p><button class="primary" @click="startJourney">Start guided mapping →</button></div>
        <template v-else>
          <div class="interpretation-controls"><div><button v-for="filter in [{id:'all',label:'Balanced view'},{id:'strength',label:'Strengths'},{id:'challenge',label:'Challenges'},{id:'context',label:'Context shifts'}]" :key="filter.id" :aria-pressed="interpretationFilter===filter.id" :class="{active:interpretationFilter===filter.id}" @click="interpretationFilter=filter.id">{{ filter.label }}</button></div><span>{{ visibleInterpretationPatterns.length }} exploratory patterns suggested</span></div>

          <div class="pattern-cards">
            <article v-for="pattern in visibleInterpretationPatterns" :key="pattern.id" class="pattern-card" :class="[`confidence-${pattern.evidence.confidence}`, `view-${interpretationFilter}`]">
              <div class="pattern-card-head"><span>{{ pattern.icon }}</span><div><small>{{ pattern.evidence.label }}</small><h2>{{ pattern.title }}</h2></div></div>
              <div class="pattern-two-sides">
                <section v-if="interpretationFilter!=='challenge'"><span>Potential strength</span><p>{{ pattern.strength }}</p></section>
                <section v-if="interpretationFilter!=='strength'"><span>Possible challenge</span><p>{{ pattern.challenge }}</p></section>
              </div>
              <div v-if="pattern.extremes" class="pattern-context-note"><b>Context signal</b><p>{{ stats.find(s=>s.id===pattern.extremes.id)?.label }} is {{ pattern.extremes.data.gap }} points higher in {{ pattern.extremes.data.high.context.label.toLowerCase() }} than {{ pattern.extremes.data.low.context.label.toLowerCase() }}. Treat the setting as part of the pattern.</p></div>
              <div class="pattern-supports"><span>Conditions worth testing</span><ul><li v-for="support in pattern.supports" :key="support">{{ support }}</li></ul></div>
              <div class="pattern-evidence"><span v-for="statId in pattern.stats" :key="statId">{{ stats.find(s=>s.id===statId)?.label }} <b>{{ resultScore(statId) }}</b></span></div>
              <p class="pattern-watch"><b>Keep in mind:</b> {{ pattern.watch }}</p>
            </article>
          </div>

          <div v-if="nextContext" class="interpretation-next"><div><span class="section-kicker">Improve this interpretation</span><h2>Measure {{ nextContext.label.toLowerCase() }} next.</h2><p>Another completed context can show whether these patterns remain stable, intensify or reverse in that setting.</p></div><button class="primary" @click="startContextAssessment(nextContext.id)">Start next context →</button></div>

          <div class="interpretation-method"><div><span class="section-kicker">How these statements are made</span><h2>No score is inherently a strength or a problem.</h2></div><div><p>Cards appear only when a combination crosses a provisional rule. General self provides an early indication; measured contexts show whether it repeats or varies. A challenge describes likely friction under certain demands—not a defect in the person.</p><p>The interpretation follows a person–environment-fit and strengths-based direction. Public use still requires validation of thresholds, false-positive testing, lived-experience review and clear governance for consequential use.</p><div><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC9978378/" target="_blank" rel="noreferrer">Strengths-based environments ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8584340/" target="_blank" rel="noreferrer">Sensitivity in supportive and difficult settings ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10430771/" target="_blank" rel="noreferrer">Neurodiversity-affirming framework ↗</a></div></div></div>
        </template>

        <section class="interpretation-method research-workspace" aria-label="Research hypotheses">
          <div><span class="section-kicker">Research workspace · candidate explanations</span><h2>Questions to test, not conclusions</h2><p>Choose a question to inspect competing explanations. None is inferred, ranked or validated by these self-reports.</p></div>
          <div>
            <label for="research-question">Research question</label>
            <select id="research-question" v-model="researchQuestionId"><option v-for="question in researchQuestions" :key="question.id" :value="question.id">{{ question.title }}</option></select>
            <p><b>Candidate family:</b> {{ researchInspection.mechanismFamily.label }} (conceptual, not measured)</p>
            <p><b>Available retrospective observations:</b> {{ researchInspection.evidence.observationCount }} across {{ researchInspection.evidence.distinctContexts }} context(s). {{ researchInspection.evidence.contextSessionsWithFactor }} context sessions record the relevant factor. Historical records are not linked by timestamps.</p>
            <article v-for="alternative in researchInspection.alternatives" :key="alternative.id" class="research-alternative">
              <b>{{ alternative.label }} · untested</b>
              <p>{{ alternative.explanation }}</p><p><b>Testable prediction:</b> {{ alternative.prediction }}</p>
            </article>
            <p><small>These are conceptual possibilities, not personalized causal explanations. Retrospective self-report cannot identify neural mechanisms.</small></p>
          </div>
        </section>

        <section class="interpretation-method research-workspace" aria-label="Individual functional model">
          <div><span class="section-kicker">Individual functional model · candidate relations</span><h2>Explore how experiences may relate.</h2><p>Inspect competing explanations and the actual observations available to investigate them. This is not a fitted model or a recommendation about how you should function.</p></div>
          <div><button class="primary" @click="go('functional-model')">Open functional model →</button></div>
        </section>

        <div class="workspace-privacy"><p><b>Want to investigate a particular question?</b> You can choose a prospective observation plan, without trying to change your behavior.</p><button class="secondary" @click="openResearch('plans')">Explore research plans →</button></div>
      </section>
</template>
