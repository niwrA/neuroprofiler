<script setup>
import {computed,nextTick,onBeforeUnmount,onMounted,ref} from 'vue'
import {createShapeRecallSession} from '../domain/shape-location-recall.js'
import {useActivityGuard} from '../experience/use-activity-guard.js'

const props=defineProps({execute:{type:Function,required:true}})
const emit=defineEmits(['done'])
const session=createShapeRecallSession(props.execute)
const view=ref(session.snapshot()), descriptor=ref(null), dialog=ref(null), heading=ref(null), grid=ref(null), firstTool=ref(null), activeCell=ref(0)
const variant=ref('scattered'), gridSize=ref(4), pieceCount=ref(6), shapeCount=ref(3), exposureMs=ref(4000)
const error=ref(''), answerVisible=ref(false), copyStatus=ref(''), manual=ref(false)
const phase=computed(()=>view.value.phase)
const active=computed(()=>phase.value==='show'||phase.value==='recall')
const rules=computed(()=>descriptor.value?.variants.find(v=>v.id===variant.value))
const width=computed(()=>view.value.settings?.gridSize??gridSize.value)
const cells=computed(()=>Array.from({length:width.value**2},(_,i)=>i))
const palette=computed(()=>descriptor.value?.shapes.slice(0,view.value.settings?.shapeCount??shapeCount.value)??[])
const placements=computed(()=>new Map((view.value.placements??[]).map(({cell,shape})=>[cell,shape])))
const targets=computed(()=>new Map((view.value.targets??[]).map(({cell,shape})=>[cell,shape])))
const legend={circle:'●',square:'■',triangle:'▲',diamond:'◆',erase:'×'}
const modeName={scattered:'Scattered shapes',pixels:'Pixel patterns'}
const reading=computed(()=>phase.value==='show'||answerVisible.value?targets.value:placements.value)
const outcome=computed(()=>view.value.outcome)
useActivityGuard(()=>active.value?{kind:'task',label:'Shapes & locations'}:null)

let timer=null,frame=null
function clearTiming(){
 if(timer!==null)clearTimeout(timer)
 if(frame!==null)cancelAnimationFrame(frame)
 timer=frame=null
}
function pickVariant(event){
 variant.value=event.target.value
 const pixels=variant.value==='pixels'
 gridSize.value=pixels?5:4
 pieceCount.value=pixels?8:6
 shapeCount.value=pixels?2:3
}
function step(run){
 try{view.value=run();error.value='';return true}
 catch(e){error.value=e.message;return false}
}
function moveFocus(i){
 activeCell.value=i
 return nextTick(()=>grid.value?.querySelector('[data-cell="'+i+'"]')?.focus())
}
function start(){
 clearTiming()
 if(!step(()=>session.start({variant:variant.value,gridSize:gridSize.value,pieceCount:pieceCount.value,shapeCount:shapeCount.value,exposureMs:exposureMs.value,seed:crypto.getRandomValues(new Uint32Array(1))[0]})))return
 nextTick(()=>heading.value?.focus({preventScroll:true}))
 // Start the viewing interval after a painted frame. This is not recorded timing.
 frame=requestAnimationFrame(()=>{
  frame=requestAnimationFrame(()=>{
   frame=null
   timer=setTimeout(()=>{
    timer=null
    if(document.hidden)return interrupt()
    if(step(()=>session.conceal()))nextTick(()=>firstTool.value?.focus({preventScroll:true}))
   },view.value.settings.exposureMs)
  })
 })
}
function choose(tool){step(()=>session.select(tool))}
function place(cell){
 activeCell.value=cell
 if(view.value.tool===null){error.value='Choose a shape first.';return}
 step(()=>session.place(cell))
}
function move(event,cell){
 const column=cell%width.value
 const row=Math.floor(cell/width.value)
 const keys={ArrowUp:row>0?cell-width.value:cell,ArrowDown:row<width.value-1?cell+width.value:cell,ArrowLeft:column>0?cell-1:cell,ArrowRight:column<width.value-1?cell+1:cell,Home:row*width.value,End:(row+1)*width.value-1}
 if(Object.hasOwn(keys,event.key)){event.preventDefault();moveFocus(keys[event.key])}
}
function nameCell(cell){
 const position='Row '+(Math.floor(cell/width.value)+1)+', column '+(cell%width.value+1)
 return position+': '+(reading.value.get(cell)??'empty')
}
function finish(){
 if(step(()=>session.finish())) nextTick(()=>heading.value?.focus({preventScroll:true}))
}
function reset(){
 clearTiming();step(()=>session.reset());activeCell.value=0;answerVisible.value=false;copyStatus.value='';manual.value=false
 nextTick(()=>heading.value?.focus({preventScroll:true}))
}
function interrupt(){
 if(active.value){reset();error.value='The round was interrupted. Start a fresh round when you are ready.'}
}
function onVisibility(){if(document.hidden)interrupt()}
const summary=computed(()=>{
 const r=outcome.value,s=view.value.settings
 if(!r||!s)return ''
 return ['Memory Garden | '+modeName[r.variant]+' summary v1',
  'Task: unaided shape and location recall; no feedback before submission',
  'Grid: '+s.gridSize+' × '+s.gridSize+'; pieces: '+s.pieceCount+'; different shapes: '+s.shapeCount,
  'Viewing time setting: '+s.exposureMs/1000+' s; recall: untimed',
  'Protocol: '+r.protocolRevision,
  'Locations: '+r.locations+'/'+r.targets+'; exact pieces: '+r.matches+'/'+r.targets,
  'Wrong shapes: '+r.substitutions+' ('+r.reciprocalPairs+' possible swap pairs); extra: '+r.extras+'; missed: '+r.omissions,
  'Single exploratory round, not a validated memory score.'].join('\n')
})
async function copy(){
 const result=view.value,text=summary.value
 try{
  await navigator.clipboard.writeText(text)
  if(view.value!==result)return
  copyStatus.value='Round summary copied.';manual.value=false
 }catch{
  if(view.value!==result)return
  copyStatus.value='Select and copy the summary below.';manual.value=true
  await nextTick();dialog.value?.focus();dialog.value?.select()
 }
}
onMounted(()=>{
 document.addEventListener('visibilitychange',onVisibility);window.addEventListener('blur',interrupt)
 try{descriptor.value=props.execute('game.shape-location.describe',{})}catch(e){error.value=e.message}
 heading.value?.focus({preventScroll:true})
})
onBeforeUnmount(()=>{clearTiming();document.removeEventListener('visibilitychange',onVisibility);window.removeEventListener('blur',interrupt)})
</script>

<template>
 <section class="workspace-view shape-recall" aria-label="Shapes & locations">
  <header class="page-intro"><h1 ref="heading" tabindex="-1">Shapes &amp; locations</h1>
   <p v-if="phase==='setup'">Remember which shape was in each square.</p>
   <p v-else-if="phase==='show'">Look at the pattern. It will disappear on its own.</p>
   <p v-else-if="phase==='recall'">Choose a shape, then place it on the grid. You can change your layout until you submit.</p>
   <p v-else>{{modeName[outcome.variant]}} · Round results</p>
  </header>
  <p v-if="error" role="alert">{{error}}</p>
  <template v-if="phase==='setup'&&rules">
   <div class="shape-settings">
    <label>Challenge<select :value="variant" @change="pickVariant"><option value="scattered">Scattered shapes</option><option value="pixels">Pixel patterns</option></select></label>
    <template v-if="variant==='scattered'">
     <label>Grid size<select v-model.number="gridSize"><option v-for="n in rules.grids" :key="n" :value="n">{{n}} × {{n}}</option></select></label>
     <label>Pieces<select v-model.number="pieceCount"><option v-for="n in rules.loads" :key="n" :value="n">{{n}}</option></select></label>
     <label>Different shapes<select v-model.number="shapeCount"><option v-for="n in rules.palettes" :key="n" :value="n">{{n}}</option></select></label>
    </template>
    <label>Viewing time<select v-model.number="exposureMs"><option v-for="ms in rules.exposures" :key="ms" :value="ms">{{ms/1000}} s</option></select></label>
   </div>
   <p v-if="variant==='pixels'" class="widget-meta">An original 5 × 5 design with eight pieces. Recognizing an image can make it easier to remember, so these results stay separate.</p>
   <div class="shape-actions"><button type="button" class="primary" @click="start">Start round</button><button type="button" class="secondary" @click="emit('done')">Back to Discover</button></div>
   <p class="widget-meta">This is a visual recall activity. There is no time limit for placing shapes and nothing is saved to your profile.</p>
  </template>
  <template v-else-if="phase!=='setup'">
   <div v-if="phase==='recall'" class="shape-palette" role="group" aria-label="Choose shape">
    <button v-for="(tool,index) in [...palette,'erase']" :key="tool" :ref="el=>{if(index===0)firstTool=el}" type="button" class="secondary shape-tool" :aria-pressed="view.tool===tool" @click="choose(tool)"><span aria-hidden="true">{{legend[tool]}}</span> {{tool}}</button>
   </div>
   <div v-if="phase==='result'" class="shape-results">
    <dl><div><dt>Locations remembered</dt><dd>{{outcome.locations}} / {{outcome.targets}}</dd></div><div><dt>Right shape and place</dt><dd>{{outcome.matches}} / {{outcome.targets}}</dd></div><div><dt>Wrong shapes</dt><dd>{{outcome.substitutions}}</dd></div><div><dt>Missed locations</dt><dd>{{outcome.omissions}}</dd></div><div><dt>Extra placements</dt><dd>{{outcome.extras}}</dd></div><div><dt>Possible swap pairs</dt><dd>{{outcome.reciprocalPairs}}</dd></div></dl>
    <p v-if="outcome.reciprocalPairs" class="widget-meta">Two shapes in each pair match if their places are switched.</p>
    <div class="shape-actions"><button type="button" class="secondary" :aria-pressed="answerVisible" @click="answerVisible=!answerVisible">Show answer</button><button type="button" class="secondary" @click="copy">Copy round summary</button></div>
    <p v-if="copyStatus" role="status" class="widget-meta">{{copyStatus}}</p>
    <label v-if="manual">Round summary<textarea ref="dialog" rows="7" readonly :value="summary"></textarea></label>
    <p class="widget-meta">This round is not a validated memory score.</p>
   </div>
   <div ref="grid" class="shape-grid" :style="{'--shape-cols':width}" role="group" :aria-label="phase==='show'?'Pattern to remember':phase==='recall'?'Recall grid':answerVisible?'Correct layout':'Your layout'">
    <template v-for="i in cells" :key="i">
     <button v-if="phase==='recall'" type="button" class="shape-cell" :class="{occupied:reading.has(i)}" :data-cell="i" :tabindex="i===activeCell?0:-1" :aria-label="nameCell(i)" @focus="activeCell=i" @keydown="move($event,i)" @click="place(i)"><span aria-hidden="true">{{legend[reading.get(i)]}}</span></button>
     <div v-else class="shape-cell" :class="{occupied:reading.has(i)}" :data-cell="i" :role="phase==='result'?'img':undefined" :aria-label="phase==='result'?nameCell(i):undefined" :aria-hidden="phase==='show'?true:undefined"><span aria-hidden="true">{{legend[reading.get(i)]}}</span></div>
    </template>
   </div>
   <p v-if="phase==='recall'" class="widget-meta">Arrow keys move between squares. Press Enter or Space to place the selected shape.</p>
   <div class="shape-actions">
    <button v-if="phase==='recall'" type="button" class="primary" @click="finish">Submit layout</button>
    <button v-if="active" type="button" class="secondary" @click="reset">Cancel round</button>
    <template v-if="phase==='result'"><button type="button" class="primary" @click="reset">Next round</button><button type="button" class="secondary" @click="emit('done')">Back to Discover</button></template>
   </div>
  </template>
 </section>
</template>

<style scoped>
.shape-recall{max-width:45rem}
.shape-settings,.shape-actions,.shape-palette{display:flex;flex-wrap:wrap;gap:.45rem;align-items:end;margin:.55rem 0}
.shape-settings label{display:grid;min-width:6.25rem;font-size:.925rem;gap:.25rem}
.shape-palette{align-items:center}
.shape-tool{text-transform:capitalize;min-height:44px;min-width:44px}
.shape-tool[aria-pressed="true"],button[aria-pressed="true"]{outline:2px solid currentColor;outline-offset:-3px}
.shape-grid{display:grid;grid-template-columns:repeat(var(--shape-cols),minmax(0,1fr));gap:.22rem;max-width:28rem;margin:.75rem 0}
.shape-cell{padding:0;display:grid;place-items:center;aspect-ratio:1;min-width:0;border:1px solid currentColor;border-radius:.34rem;background:transparent;color:inherit;font-size:clamp(1.25rem,6vw,2.25rem);line-height:1}
.shape-cell.occupied{background:color-mix(in srgb,currentColor 9%,transparent)}
.shape-cell:focus-visible{outline:3px solid currentColor;outline-offset:-3px}
.shape-actions>button{min-height:44px}
.shape-results dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(8.5rem,1fr));gap:.45rem 1rem;margin:.6rem 0}
.shape-results dl>div{border-inline-start:1px solid currentColor;padding-inline-start:.5rem}
.shape-results dt{font-size:.875rem}
.shape-results dd{font-weight:650;margin:0}
.shape-results textarea{display:block;width:100%;margin:.3rem 0}
</style>
