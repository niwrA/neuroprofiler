<script setup>
import PortablePersonModelExport from './PortablePersonModelExport.vue'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const emit=defineEmits(['navigate','export','export-raw','reset'])
const go=id=>emit('navigate',id)
const exportProfile=()=>emit('export')
const resetLocal=()=>emit('reset')
</script>
<template>
<section class="method-view">
        <div class="page-intro"><p class="eyebrow">About the project</p><h1>Methods and privacy</h1><p>See how observations are recorded, what the results mean, and what you can export or delete.</p></div>
        <section class="dashboard-widget privacy-controls" aria-labelledby="privacy-controls-title">
          <h2 id="privacy-controls-title">Your saved data</h2>
          <p>Data stays in this browser. Saving results, keeping start markers and exporting are separate choices.</p>
          <div class="privacy-control-items">
            <div><h3>Private summary</h3><p>Your profile summary, without the full raw observation records.</p><button class="secondary" @click="exportProfile">Download private summary</button></div>
            <div><h3>Private raw records</h3><p>Includes precise times, answers, conditions and notes. Confirm before downloading; only share if you choose.</p><button class="secondary" @click="emit('export-raw')">Export private observation records</button></div>
            <div><h3>Delete data</h3><p>Delete individual results in their saved histories. In Measurement programmes, open Details to review or clear retained start markers independently.</p><div class="privacy-actions"><button class="secondary" @click="go('longitudinal')">Measurement programmes</button><button class="danger-link" @click="resetLocal">Erase all local profiles</button></div></div>
          </div>
        </section>
        <PortablePersonModelExport :execute="props.execute" :revision="props.revision" />
        <div class="method-stack">
          <article><span>01</span><div><h2>Exploratory ordered responses</h2><p>No fixed personality types. The original codes are ordered response labels, not established interval measurements. New instruments retain verbal categories and keep missing answers separate.</p></div><code>trait.value: 0…100</code></article>
          <article><span>02</span><div><h2>Separate kinds of evidence</h2><p>Self-report, context reports, optional tasks and wearable observations remain visible as distinct sources. Agreement adds confidence; disagreement adds information.</p></div><code>evidence: self_report</code></article>
          <article><span>03</span><div><h2>Context before conclusions</h2><p>Expression, capacity, preference and cost are measured separately. A socially capable person may still prefer less interaction or need more recovery afterward.</p></div><code>context.cost: 0…100</code></article>
          <article><span>04</span><div><h2>Understanding before change</h2><p>Voluntary naturalistic observation plans investigate questions the person chooses. No behavior change or intervention is required, and no causal or clinical claim is made.</p></div><code>causalClaim: false</code></article>
          <article><span>05</span><div><h2>Measured contexts, not assumed personalities</h2><p>Broad life-context answers tailor the scenarios. Each context keeps its own responses and evidence status; a highlighted difference is an observation to investigate, not an explanation of cause.</p></div><code>context.measured: true</code></article>
        </div>
        <div class="research-note"><span class="section-kicker">Research direction</span><h2>Why repeat measurement by context?</h2><p>Personality science supports both relative stability and meaningful within-person variability. Repeated real-world sampling can reduce some limitations of broad retrospective reports, although it introduces its own burden and response biases. The next methodological step should therefore combine tailored retrospective scenarios with short repeated check-ins, then validate the resulting scales independently.</p><div><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC5596082/" target="_blank" rel="noreferrer">Dynamic personality science ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10779927/" target="_blank" rel="noreferrer">Ecological momentary assessment ↗</a><a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC12044207/" target="_blank" rel="noreferrer">Variability and response bias ↗</a></div></div>

        <p class="prototype-warning"><b>Prototype status:</b> The interaction model and scoring architecture are functional, but the current questions and scores are illustrative. Public use requires psychometric validation, licensing review, accessibility testing and independent expert review.</p>
      </section>
</template>

<style scoped>
.privacy-control-items{display:grid;gap:.8rem;min-width:0}.privacy-control-items h3{margin:.25rem 0;font-size:1rem}.privacy-control-items p{margin:.25rem 0 .45rem}.privacy-control-items button{min-height:44px}.privacy-actions{display:flex;flex-wrap:wrap;gap:.5rem}.privacy-controls{min-width:0}
</style>
