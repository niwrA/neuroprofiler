<script setup>
defineProps({pair:{type:Object,required:true}})
const glyph={circle:'●',square:'■',triangle:'▲',diamond:'◆',star:'★',cross:'✚'}
</script>
<template>
 <div class="pattern-pair" role="group" :aria-label="'Left: '+pair.left.quantity+' '+pair.left.shape+'; right: '+pair.right.quantity+' '+pair.right.shape">
  <div v-for="side in ['left','right']" :key="side" class="pattern-side"><span class="pattern-glyphs" aria-hidden="true"><span v-for="n in pair[side].quantity" :key="n">{{ glyph[pair[side].shape] }}</span></span><small aria-hidden="true">{{ pair[side].quantity }} × {{ pair[side].shape }}</small></div>
 </div>
</template>
