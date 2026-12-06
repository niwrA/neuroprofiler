<script setup>
import {computed,ref} from 'vue'
import {stats} from '../data.js'
import {downloadJson} from '../adapters/browser-export.js'
const props=defineProps({execute:{type:Function,required:true},revision:Number})
const evidenceCatalog=computed(()=>{props.revision;return props.execute('evidence.catalog')})
const validationDataQuality=computed(()=>{props.revision;return props.execute('evidence.audit')})
const validationEvidence=computed(()=>evidenceCatalog.value.validationEvidence)
const validationConstructs=computed(()=>evidenceCatalog.value.validationConstructs)
const researchProtocolStudies=computed(()=>evidenceCatalog.value.researchProtocolStudies)
const researchItemAudit=computed(()=>evidenceCatalog.value.researchItemAudit)
const itemReviews=computed(()=>evidenceCatalog.value.itemReviews)
const itemReviewMethod=computed(()=>evidenceCatalog.value.itemReviewMethod)
const itemReviewSummary=computed(()=>evidenceCatalog.value.itemReviewSummary)
const itemArchiveComparison=computed(()=>evidenceCatalog.value.itemArchiveComparison)
const selectedReviewId=ref('focus')
const selectedItemReview=computed(()=>itemReviews.value.find(i=>i.constructId===selectedReviewId.value)||itemReviews.value[0])
const exportDefinition=(id,filename)=>downloadJson(props.execute('export.definition',{definitionId:id}),filename)
const exportValidationReport=()=>exportDefinition('validation','neuroprofiler-validation-methodology-v5.json')
const exportResearchProtocolDraft=()=>exportDefinition('protocol','neuroprofiler-measurement-research-protocol-v6-DRAFT.json')
const exportItemReview=()=>exportDefinition('itemReview','neuroprofiler-item-content-review-v7-DRAFT.json')
</script>
<template>
 <div class="evidence-workspace"><section class="interpretation-method research-workspace" aria-label="Scientific validation status">
          <div><span class="section-kicker">Scientific foundation · evidence status</span><h2>What has—and has not—been validated?</h2><p>The 0–100 values are exploratory self-reports, not clinical or neural measurements, normative percentiles or diagnostic scores.</p></div>
          <div>
            <p><b>{{ validationConstructs }} exploratory constructs</b> · <b>{{ validationEvidence.counts.not_evaluated }} of {{ validationEvidence.totalDomains }} validation domains not yet evaluated.</b></p>
            <p>Content validity, response processes, internal structure, reliability, measurement invariance, external relations and consequences of use.</p>
            <p><b>Local data-quality check:</b> {{ validationDataQuality.observations.usable }} usable of {{ validationDataQuality.observations.recorded }} raw self-reports; {{ validationDataQuality.observations.excluded }} excluded; {{ validationDataQuality.observations.legacy }} migrated legacy reports.</p>
            <p><b>Explicitly linked research sessions:</b> {{ validationDataQuality.linkedResearch.structurallyLinked }} of {{ validationDataQuality.linkedResearch.recorded }}.</p>
            <p><small>These counts describe provenance and structure, not accuracy, reliability or validity. More entries do not validate the instrument.</small></p>
            <button class="secondary" @click="exportValidationReport">Export methodology and quality summary (JSON)</button>
          </div>
        </section>

        <section class="interpretation-method research-workspace" aria-label="Research protocol planning">
          <div><span class="section-kicker">Measurement research · planning only</span><h2>How could these items be tested?</h2><p>Five proposed studies. None is preregistered, approved, executed or used to upgrade validity.</p></div>
          <div>
            <p><b>{{ researchProtocolStudies.length }} draft studies</b> · <b>{{ researchItemAudit.recorded }} item definitions</b> · {{ researchItemAudit.incompleteWording.length }} missing general item wordings or options.</p>
            <p>General item wording and context templates are taken from the live instrument. V7 archives the source definitions separately; a reviewed administration and scoring version is still required before participant research.</p>
            <ul><li v-for="study in researchProtocolStudies" :key="study.id"><b>{{ study.id }} · {{ study.title }}</b> — {{ study.objective }}</li></ul>
            <p><small>Draft protocols are planning aids, not ethics approval, preregistration or proof of reliability or validity.</small></p>
            <button class="secondary" @click="exportResearchProtocolDraft">Export draft research protocol (JSON)</button>
          </div>
        </section>

        <section class="interpretation-method research-workspace" aria-label="Preliminary item content review">
          <div>
            <span class="section-kicker">Measurement research · source-based design review</span>
            <h2>What does each question actually ask?</h2>
            <p>Inspect the original item and possible alternative interpretations. The live questionnaire has not changed. This is a preliminary design critique, not an independent content-validity study or a judgment about a person.</p>
            <p><b>{{ itemReviewSummary.count }} general items reviewed</b> · {{ itemReviewSummary.separateFacets }} flagged for separating facets · {{ itemReviewSummary.refineScope }} flagged for clarifying scope.</p>
          </div>
          <div>
            <p><b>Source archive:</b> {{ itemArchiveComparison.archive.instrumentVersion }} · {{ itemArchiveComparison.matchesArchivedDefinitions ? 'Live data definitions match the archived version' : 'Definitions differ — review required' }}. This does not verify administration or scoring.</p>
            <label for="item-review-select">Choose a general item</label>
            <select id="item-review-select" v-model="selectedReviewId">
              <option v-for="item in itemReviews" :key="item.constructId" :value="item.constructId">{{ stats.find(stat => stat.id === item.constructId)?.label || item.constructId }}</option>
            </select>
            <article v-if="selectedItemReview" class="research-alternative">
              <p><b>Original question</b><br>{{ selectedItemReview.originalQuestion }}</p>
              <details><summary>Original response options (ordinal codes)</summary>
                <ol><li v-for="option in selectedItemReview.originalOptions" :key="option.value"><b>{{ option.label }} ({{ option.value }})</b> — {{ option.detail }}</li></ol>
              </details>
              <p><b>Scope in this scenario:</b> {{ selectedItemReview.observedScope }}</p>
              <p><b>Possible design concern:</b> {{ selectedItemReview.designConcern }}</p>
              <p><b>Proposed investigation:</b> {{ selectedItemReview.proposedInvestigation }}</p>
              <p><b>Example cognitive-interview question:</b> {{ selectedItemReview.interviewProbe }}</p>
              <p><small>Relevance, comprehensiveness and comprehensibility remain formally unevaluated.</small></p>
            </article>
            <details><summary>Cross-cutting limitations and review sources</summary>
              <ul><li v-for="limitation in itemReviewMethod.commonLimitations" :key="limitation">{{ limitation }}</li></ul>
              <ul><li v-for="source in itemReviewMethod.sources" :key="source.url"><a :href="source.url" target="_blank" rel="noopener noreferrer">{{ source.title }}</a> — {{ source.role }}</li></ul>
            </details>
            <p>The contextual templates are archived, but their individual instantiations and equivalence across settings still need separate investigation.</p>
            <button class="secondary" @click="exportItemReview">Export preliminary item review (JSON)</button>
          </div>
        </section></div>
</template>
