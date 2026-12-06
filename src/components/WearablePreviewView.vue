<script setup>
import {reactive} from 'vue'
import {describeSelectedFile} from '../adapters/browser-export.js'
const wearable=reactive({loaded:false,name:'',size:0,updated:'',status:'metadata_only'})
function importWearable(event){const file=event.target.files?.[0];if(file)Object.assign(wearable,describeSelectedFile(file))}

</script>
<template>
<section class="rhythms-view">
        <div class="page-intro"><p class="eyebrow">Optional wearable layer</p><h1>Notice your<br><em>living rhythms.</em></h1><p>Explore the future local wearable import flow. This version only previews file metadata; no wearable observations are created.</p></div>
        <div v-if="!wearable.loaded" class="import-panel">
          <div class="import-art"><span class="watch-ring"></span><span class="pulse-line">⌁</span></div>
          <div class="import-copy"><span class="section-kicker">Private local import</span><h2>Your data stays with you.</h2><p>This prototype previews the privacy and data flow. It does not upload the selected file or send it to a server.</p>
            <label class="primary file-button">Choose Garmin or CSV file<input type="file" accept=".fit,.csv,.json,.zip" @change="importWearable"></label>
            <small>File selection preview only: FIT, CSV, JSON and ZIP · no contents read</small>
          </div>
        </div>
        <template v-else>
          <div class="file-summary"><div><span class="file-icon">⌁</span><div><b>{{ wearable.name }}</b><small>{{ Math.max(1,Math.round(wearable.size/1024)) }} KB · Modified {{ wearable.updated }}</small></div></div><span class="local-badge">✓ Local only</span></div>
          <div class="research-alternative"><h2>File metadata only</h2><p>No file contents have been read or parsed. No sleep, movement, heart rate or location information has been detected or imported. A format-specific parser is required before this file can contribute observations.</p><button class="secondary" @click="wearable.loaded=false">Clear selection</button></div>
        </template>
        <div class="wearable-instructions">
          <div class="wearable-help-heading"><span class="section-kicker">How to get your data</span><h2>Start with an export you can inspect.</h2><p>Choose the smallest export that answers your question. Files stay on this device in the current prototype; exact location and raw GPS are excluded from the reduced profile export.</p></div>
          <div class="wearable-help-grid">
            <article><span>Garmin · recommended</span><h3>Wellness data</h3><ol><li>Open Garmin Connect in a web browser.</li><li>Open your profile, then Account Settings and Account Information.</li><li>Choose a date under Export Wellness Data.</li><li>Download the ZIP containing sleep, stress, HRV, steps and related FIT files.</li></ol><a href="https://support.garmin.com/en-US/?faq=W1TvTPW8JZ6LfJSfK512Q8" target="_blank" rel="noreferrer">Official Garmin export guide ↗</a></article>
            <article><span>Garmin · longer history</span><h3>Full account archive</h3><ol><li>Open Garmin Account Data Management.</li><li>Choose Export Your Data, then Request Data Export.</li><li>Garmin emails a download link when the archive is ready.</li><li>Select only relevant wellness files before local import.</li></ol><a href="https://support.garmin.com/en-US/?faq=W1TvTPW8JZ6LfJSfK512Q8" target="_blank" rel="noreferrer">Official Garmin instructions ↗</a></article>
            <article><span>Other ecosystems</span><h3>Apple Health or Google Fit</h3><p>Apple Health can export its full local health archive from the Health app’s profile menu. Google Fit data can be requested through Google Takeout. These formats need dedicated parsers before the prototype can analyse them.</p><div><a href="https://support.apple.com/en-us/108779" target="_blank" rel="noreferrer">Apple Health instructions ↗</a><a href="https://support.google.com/fit/answer/3024190?hl=en" target="_blank" rel="noreferrer">Google Fit export ↗</a></div></article>
          </div>
          <p class="wearable-api-note"><b>For a future automatic connection:</b> Garmin’s Health API provides all-day summaries such as sleep, heart rate, steps and stress, but it is a developer integration—not the anonymous local-file route used here. <a href="https://developer.garmin.com/gc-developer-program/health-api/" target="_blank" rel="noreferrer">Garmin Health API ↗</a></p>
        </div>
        <div class="wearable-principles"><article><b>Compare with yourself</b><p>Personal baselines are usually more useful than population rankings for physiological signals.</p></article><article><b>Trends over moments</b><p>Repeated patterns matter more than a single night or a single vendor score.</p></article><article><b>Observation, not diagnosis</b><p>Consumer wearable data cannot determine mood, personality or medical conditions.</p></article></div>
      </section>
</template>
