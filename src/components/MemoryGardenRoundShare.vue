<script setup>
import {computed,nextTick,ref} from 'vue'

const props=defineProps({round:{type:Object,required:true},result:{type:Object,required:true}})
const status=ref(''),manual=ref(false),field=ref(null)
const summary=computed(()=>[
 'Memory Garden | round summary v1',
 'Task: unaided visual location recall; no feedback before submission',
 `Grid: ${props.round.gridSize} × ${props.round.gridSize}; shapes: ${props.round.objectCount}`,
 `Viewing time setting: ${props.round.exposureMs/1000} s; recall: untimed`,
 `Pattern generator: ${props.round.generatorRevision}`,
 `Remembered: ${props.result.hits}/${props.result.targets}; extra: ${props.result.falseSelections}; missed: ${props.result.misses}`,
 'Single exploratory round, not a validated memory score.'
].join('\n'))

async function copy(){
 try{
  await navigator.clipboard.writeText(summary.value)
  status.value='Round summary copied.'
  manual.value=false
 }catch{
  status.value='Select and copy the summary below.'
  manual.value=true
  await nextTick()
  if(field.value){field.value.focus();field.value.select()}
 }
}
</script>

<template>
 <div>
  <div class="memory-actions"><button type="button" class="secondary" @click="copy">Copy round summary</button></div>
  <p v-if="status" role="status" class="widget-meta">{{status}}</p>
  <label v-if="manual">Round summary<textarea ref="field" rows="7" readonly :value="summary"></textarea></label>
 </div>
</template>
