<script setup>
import {onMounted,ref} from 'vue'
import {DISCOVERY_GROUPS} from '../experience/participant-navigation.js'
const emit=defineEmits(['navigate'])
const heading=ref(null)
onMounted(()=>heading.value?.focus({preventScroll:true}))
</script>
<template>
 <section class="workspace-view discovery-home" aria-label="Discover activities">
  <header class="page-intro"><p class="eyebrow">Discover</p><h1 ref="heading" tabindex="-1">Learn about yourself.</h1><p>Choose what interests you today. There is no required sequence and you can stop at any time.</p></header>
  <div class="discovery-list">
   <section v-for="group in DISCOVERY_GROUPS" :key="group.id" class="discovery-group">
    <div><h2>{{group.name}}</h2><p>{{group.description}}</p></div>
    <div class="discovery-choices">
     <button v-for="item in group.items" :key="item.id" class="discovery-choice" :aria-label="item.label" :aria-describedby="'discover-desc-'+item.id" @click="emit('navigate',item.id)"><span><strong>{{item.label}}</strong><small :id="'discover-desc-'+item.id">{{item.description}}</small></span><span aria-hidden="true">→</span></button>
    </div>
   </section>
  </div>
  <p class="widget-meta">Voluntary exploratory activities. A result is not a diagnosis or a measure of general capacity.</p>
 </section>
</template>
