<script setup>
import {computed,ref} from 'vue'
import {stats,groups,contexts} from '../data.js'
import {radarStats,polarPoint,radarPolygon as polygon} from '../experience/radar-geometry.js'
const props=defineProps({projection:{type:Object,required:true},visualContext:{type:String,required:true}})
const emit=defineEmits(['navigate','assess','export','detail','update:visualContext'])
const visualContext=computed({get:()=>props.visualContext,set:v=>emit('update:visualContext',v)})
const activeGroup=ref('all')
const scores=computed(()=>props.projection.values.self)
const hasGeneralEvidence=computed(()=>props.projection.hasGeneralEvidence)
const standoutStats=computed(()=>props.projection.standoutStats)
const groupScores=computed(()=>props.projection.groupScores)
const visibleStats=computed(()=>stats.filter(s=>activeGroup.value==='all'||s.group===activeGroup.value))
const contextualScore=(id,c)=>props.projection.values[c]?.[id]
const radarPolygon=(c,f=null)=>polygon(props.projection.values[c],f)
const go=id=>emit('navigate',id)
const beginAssessment=()=>emit('assess')
const exportProfile=()=>emit('export')
const openStat=stat=>emit('detail',stat)

</script>
<template>
<section class="dashboard-view">
        <div class="dashboard-heading">
          <div><p class="eyebrow">Profile · original exploratory questionnaire</p><h1>A whole person,<br><em>not a label.</em></h1><p>These are legacy ordinal self-report codes and illustrative defaults where answers are missing; not measured capacities or percentiles.</p></div>
          <div class="heading-actions"><button class="primary" @click="go('inquiry')">Explore how you function</button><button class="secondary" @click="go('patterns')">Understand reported patterns</button><button class="secondary" @click="beginAssessment">Retake map</button><button class="primary" @click="exportProfile">Export JSON ↓</button></div>
        </div>
        <div class="summary-card">
          <div class="summary-copy">
            <span class="summary-label">Your signature pattern</span>
            <h2>{{ hasGeneralEvidence ? 'Your reported tendencies' : 'Illustrative profile' }}</h2>
            <p>{{ hasGeneralEvidence ? 'These are your highest current general self-report scores, not measured neurological abilities or a ranking of your strengths.' : 'Unanswered dimensions use illustrative values. Complete the guided map before treating the profile as personal evidence.' }}</p>
            <div class="evidence-line"><span>Based on</span><b v-for="stat in standoutStats" :key="stat.id">{{ stat.label }} {{ scores[stat.id] }}</b></div>
          </div>
          <div class="summary-rings">
            <div v-for="(stat, i) in standoutStats" :key="stat.id" class="ring" :style="{ '--score': scores[stat.id], '--ring': groups.find(g => g.id === stat.group)?.color, '--i': i }">
              <span>{{ stat.label }}</span><b>{{ scores[stat.id] }}</b>
            </div>
          </div>
        </div>

        <div class="visual-section">
          <div class="visual-heading">
            <div><span class="section-kicker">Your profile, as a shape</span><h2>A web of tendencies—not a score to maximise.</h2></div>
            <div class="visual-contexts" aria-label="Choose visualised context">
              <button v-for="context in contexts" :key="context.id" :aria-pressed="visualContext===context.id" :class="{ active: visualContext === context.id }" @click="visualContext = context.id">{{ context.label }}</button>
            </div>
          </div>
          <div class="visual-grid">
            <article class="radar-card">
              <div class="chart-title"><div><span>Personality web</span><h3>{{ contexts.find(c => c.id === visualContext)?.label }}</h3></div><div class="radar-legend"><span v-if="visualContext !== 'self'"><i class="base"></i>General</span><span><i></i>{{ contexts.find(c => c.id === visualContext)?.label }}</span></div></div>
              <div class="radar-wrap">
                <svg viewBox="0 0 320 320" role="img" :aria-label="`Profile web for ${contexts.find(c => c.id === visualContext)?.label}`">
                  <polygon v-for="level in [.25,.5,.75,1]" :key="level" :points="radarPolygon('self', level)" class="radar-gridline" />
                  <line v-for="(_, index) in radarStats" :key="`axis-${index}`" x1="160" y1="160" :x2="polarPoint(index, radarStats.length, 123).x" :y2="polarPoint(index, radarStats.length, 123).y" class="radar-axis" />
                  <polygon v-if="visualContext !== 'self'" :points="radarPolygon('self')" class="radar-shape radar-base" />
                  <polygon :points="radarPolygon(visualContext)" class="radar-shape radar-current" />
                  <circle v-for="(stat,index) in radarStats" :key="`dot-${stat.id}`" :cx="polarPoint(index, radarStats.length, 18 + contextualScore(stat.id, visualContext) / 100 * 105).x" :cy="polarPoint(index, radarStats.length, 18 + contextualScore(stat.id, visualContext) / 100 * 105).y" r="3.5" class="radar-dot" />
                  <text v-for="(stat,index) in radarStats" :key="`label-${stat.id}`" :x="polarPoint(index, radarStats.length, 145).x" :y="polarPoint(index, radarStats.length, 145).y" :text-anchor="polarPoint(index, radarStats.length, 145).x < 145 ? 'end' : polarPoint(index, radarStats.length, 145).x > 175 ? 'start' : 'middle'" dominant-baseline="middle" class="radar-label">{{ stat.label }}</text>
                </svg>
              </div>
              <p class="chart-note">Distance from the centre shows the current estimate for each independent dimension. A larger area does not mean a better profile.</p>
              <div class="profile-value-table-wrap"><table class="profile-value-table"><caption>Profile web values</caption><thead><tr><th>Dimension</th><th>Code</th><th>Evidence</th></tr></thead><tbody><tr v-for="stat in radarStats" :key="stat.id"><th scope="row">{{ stat.label }}</th><td>{{ contextualScore(stat.id,visualContext) }}</td><td>{{ projection.evidence[visualContext][stat.id].measured?'Reported':'Illustrative' }}</td></tr></tbody></table></div>
            </article>

            <article class="domain-card">
              <div class="chart-title"><div><span>Domain overview</span><h3>Five parts of the map</h3></div></div>
              <div class="domain-orbits">
                <button v-for="(group,index) in groupScores" :key="group.id" class="domain-bubble" :style="{ '--domain': group.color, '--value': group.value, '--index': index }" @click="activeGroup=group.id">
                  <span>{{ group.label }}</span><b>{{ group.value }}</b><small>{{ group.id === 'fit' ? 'preference' : 'average' }}</small>
                </button>
                <div class="domain-center"><span>your</span><b>map</b></div>
              </div>
              <p class="chart-note">These rings summarise related stats for navigation. Open a domain to see the individual dimensions; the average is not a clinical or normative score.</p>
            </article>
          </div>
        </div>

        <div class="filter-row">
          <div class="group-tabs"><button :class="{active:activeGroup==='all'}" @click="activeGroup='all'">All stats</button><button v-for="group in groups" :key="group.id" :class="{active:activeGroup===group.id}" @click="activeGroup=group.id"><i :style="{background:group.color}"></i>{{ group.label }}</button></div>
          <span>Select a dimension to understand it</span>
        </div>
        <div class="stats-grid">
          <button v-for="stat in visibleStats" :key="stat.id" class="stat-card" @click="openStat(stat)">
            <div class="stat-head"><span class="stat-symbol" :style="{color:groups.find(g=>g.id===stat.group)?.color}">{{ stat.group === 'thinking' ? '◉' : stat.group === 'doing' ? '↗' : stat.group === 'connecting' ? '◇' : stat.group === 'regulation' ? '≈' : '✦' }}</span><span class="stat-kind">{{ stat.group === 'fit' ? 'Preference' : 'Trait' }}</span><b>{{ scores[stat.id] }}</b></div>
            <h3>{{ stat.label }}</h3><p>{{ stat.description }}</p>
            <div class="stat-track"><i :style="{ width: scores[stat.id] + '%', background: groups.find(g=>g.id===stat.group)?.color }"></i></div>
            <div class="stat-ends"><span>{{ stat.low }}</span><span>{{ stat.high }}</span></div>
          </button>
        </div>

        <div class="insight-row">
          <article class="insight-card dark"><span>Context insight</span><h3>Explore whether interruptions affect the way you regain your focus.</h3><button @click="go('worlds')">Explore different worlds →</button></article>
          <article class="insight-card paper"><span>Energy economy</span><h3>Explore how your experiences vary with purpose, autonomy and recovery.</h3><button @click="go('rhythms')">Open observed rhythms →</button></article>
        </div>
      </section>
</template>
