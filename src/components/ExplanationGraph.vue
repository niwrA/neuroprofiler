<script setup>
import {computed} from 'vue'
const props=defineProps({graph:{type:Object,required:true}})
const layout=computed(()=>{
 const nodes=props.graph.nodes, shared=nodes.find(n=>n.id==='z0'), others=nodes.filter(n=>n.id!=='z0')
 return {shared,first:others[0],last:others[1],direct:props.graph.edges.some(e=>e.from===others[0]?.id&&e.to===others[1]?.id)}
})
const names=id=>props.graph.nodes.find(n=>n.id===id)?.label||id
</script>
<template>
 <figure class="hypothesis-graph" aria-label="Conceptual relationship diagram">
  <div v-if="layout.shared" class="hypothesis-shared"><div class="hypothesis-node"><small>Starting report</small><b>{{ layout.shared.label }}</b></div><div class="hypothesis-fork" aria-hidden="true"><span>↙</span><span>↘</span></div></div>
  <div class="hypothesis-path">
   <div class="hypothesis-node"><small>Starting report</small><b>{{ layout.first.label }}</b></div>
   <div class="hypothesis-link" aria-hidden="true">{{ layout.direct?'⇢':'···' }}</div>
   <div class="hypothesis-node"><small>Later report</small><b>{{ layout.last.label }}</b></div>
  </div>
  <figcaption><template v-if="graph.edges.length"><span v-for="edge in graph.edges" :key="edge.from+'-'+edge.to">{{ names(edge.from) }} → {{ names(edge.to) }}<small> · proposed, not established</small></span></template><span v-else>No reproducible link proposed; not a finding of no association.</span></figcaption>
 </figure>
</template>
