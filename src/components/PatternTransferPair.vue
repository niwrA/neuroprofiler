<script setup>
import PatternPair from './PatternPair.vue'
defineProps({pair:{type:Object,required:true}})
const arrows={up:'↑',right:'→',down:'↓',left:'←'}
const side=value=>({shape:value.cue,quantity:value.amount})
</script>
<template>
 <PatternPair v-if="pair.surface!=='routes'" :pair="{left:side(pair.left),right:side(pair.right)}" />
 <div v-else class="pattern-pair" role="group" :aria-label="'Route A: '+pair.left.cue+' '+pair.left.amount+' steps; route B: '+pair.right.cue+' '+pair.right.amount+' steps'">
  <div v-for="key in ['left','right']" :key="key" class="pattern-side" aria-hidden="true">
   <strong>{{ key==='left'?'Route A':'Route B' }}</strong>
   <span class="pattern-glyphs"><span v-for="n in pair[key].amount" :key="n">{{arrows[pair[key].cue]}}</span></span>
   <small>{{pair[key].cue}} · {{pair[key].amount}} {{pair[key].amount===1?'step':'steps'}}</small>
  </div>
 </div>
</template>
