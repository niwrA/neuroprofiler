<script setup>
import {stats,groups} from '../data.js'
import {radarStats,polarPoint,radarPolygon as polygon} from '../experience/radar-geometry.js'
defineProps({profileList:Array,comparisonProfiles:Array,compareProfileIds:Array})
const emit=defineEmits(['toggle','create','open'])
const profileColors=['#ef6a4c','#2e8b72','#687cc7','#dda338','#9567a4']
const radarPolygon=(_,f)=>polygon({},f)
const profileRadarPolygon=p=>polygon(p.scores)
const profileGroupScore=(p,g)=>p.groupScores[g]
const toggleComparedProfile=id=>emit('toggle',id)
const openCreateProfile=()=>emit('create')

</script>
<template>
<section class="compare-profiles-view">
        <div class="page-intro compare-intro"><p class="eyebrow">Profiles on this device</p><h1>Different maps.<br><em>One clear view.</em></h1><p>Compare patterns without ranking people. Select up to five locally stored profiles; names can be real, nicknames or anonymous suggestions.</p></div>
        <div class="compare-controls">
          <div><span class="section-kicker">Shown in comparison</span><p>{{ comparisonProfiles.length }} of {{ Math.min(profileList.length, 5) }} selected</p></div>
          <div class="profile-chips">
            <button v-for="(profile,index) in profileList" :key="profile.id" :aria-pressed="compareProfileIds.includes(profile.id)" :class="{ selected: compareProfileIds.includes(profile.id) }" @click="toggleComparedProfile(profile.id)">
              <i :style="{ background: profileColors[index % profileColors.length] }"></i>{{ profile.name }} <span>{{ compareProfileIds.includes(profile.id) ? '✓' : '+' }}</span>
            </button>
            <button class="add-chip" @click="openCreateProfile">＋ New profile</button>
          </div>
        </div>

        <div class="comparison-dashboard">
          <article class="comparison-radar-card">
            <div class="chart-title"><div><span>Overlay view</span><h3>Personality webs</h3></div></div>
            <div class="radar-wrap">
              <svg viewBox="0 0 320 320" role="img" aria-label="Overlaid personality webs for selected profiles">
                <polygon v-for="level in [.25,.5,.75,1]" :key="level" :points="radarPolygon('self', level)" class="radar-gridline" />
                <line v-for="(_, index) in radarStats" :key="`compare-axis-${index}`" x1="160" y1="160" :x2="polarPoint(index, radarStats.length, 123).x" :y2="polarPoint(index, radarStats.length, 123).y" class="radar-axis" />
                <polygon v-for="(profile,index) in comparisonProfiles" :key="profile.id" :points="profileRadarPolygon(profile)" class="profile-radar-shape" :style="{ stroke: profileColors[profileList.findIndex(p => p.id === profile.id) % profileColors.length], fill: profileColors[profileList.findIndex(p => p.id === profile.id) % profileColors.length] }" />
                <text v-for="(stat,index) in radarStats" :key="`compare-label-${stat.id}`" :x="polarPoint(index, radarStats.length, 145).x" :y="polarPoint(index, radarStats.length, 145).y" :text-anchor="polarPoint(index, radarStats.length, 145).x < 145 ? 'end' : polarPoint(index, radarStats.length, 145).x > 175 ? 'start' : 'middle'" dominant-baseline="middle" class="radar-label">{{ stat.label }}</text>
              </svg>
            </div>
            <div class="profile-legend"><span v-for="profile in comparisonProfiles" :key="profile.id"><i :style="{ background: profileColors[profileList.findIndex(p => p.id === profile.id) % profileColors.length] }"></i>{{ profile.name }}</span></div>
            <p class="chart-note">Overlaps show similarity on these eight dimensions. Shape and area do not represent overall ability, value or compatibility.</p><div class="profile-value-table-wrap"><table class="profile-value-table"><caption>Chart values (including illustrative values)</caption><thead><tr><th>Dimension</th><th v-for="p in comparisonProfiles" :key="p.id" scope="col">{{ p.name }}</th></tr></thead><tbody><tr v-for="stat in radarStats" :key="stat.id"><th scope="row">{{ stat.label }}</th><td v-for="p in comparisonProfiles" :key="p.id">{{ p.scores[stat.id] }}</td></tr></tbody></table></div>
          </article>

          <article class="domain-comparison-card">
            <div class="chart-title"><div><span>Exact overview</span><h3>Domain patterns</h3></div></div>
            <div class="domain-compare-list">
              <div v-for="group in groups" :key="group.id" class="domain-compare-row">
                <div><b>{{ group.label }}</b><small>{{ group.id === 'fit' ? 'preference' : 'descriptive average' }}</small></div>
                <div class="profile-domain-bars">
                  <div v-for="profile in comparisonProfiles" :key="profile.id"><span>{{ profile.name }}</span><i><b :style="{ width: profileGroupScore(profile, group.id) + '%', background: profileColors[profileList.findIndex(p => p.id === profile.id) % profileColors.length] }"></b></i><strong>{{ profileGroupScore(profile, group.id) }}</strong></div>
                </div>
              </div>
            </div>
          </article>
        </div>

        <div class="profile-overview-grid">
          <article v-for="(profile,index) in comparisonProfiles" :key="profile.id">
            <div class="profile-card-head"><span :style="{ background: profileColors[profileList.findIndex(p => p.id === profile.id) % profileColors.length] }">{{ profile.name.charAt(0) }}</span><div><h3>{{ profile.name }}</h3><small>{{ profile.completed ? 'Assessment completed' : 'Example / unfinished map' }}</small></div></div>
            <p>Strongest current signals</p>
            <div class="profile-highlights"><span v-for="stat in [...stats].sort((a,b)=>(profile.scores?.[b.id]??50)-(profile.scores?.[a.id]??50)).slice(0,3)" :key="stat.id">{{ stat.label }} <b>{{ profile.scores?.[stat.id] ?? 50 }}</b></span></div>
            <button class="secondary" @click="emit('open',profile.id)">Open this map →</button>
          </article>
        </div>
        <p class="comparison-boundary"><b>Keep comparisons humane.</b> These are self-report estimates for conversation and reflection—not rankings, diagnoses, hiring evidence or predictions of relationship success.</p>
      </section>
</template>
