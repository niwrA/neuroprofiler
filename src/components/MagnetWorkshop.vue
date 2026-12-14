<script setup>
import {computed,nextTick,onMounted,ref} from 'vue'
const props=defineProps({execute:{type:Function,required:true}})
const emit=defineEmits(['done'])
const controls=[{id:'north',label:'Up',symbol:'↑'},{id:'west',label:'Left',symbol:'←'},{id:'south',label:'Down',symbol:'↓'},{id:'east',label:'Right',symbol:'→'}]
const arrowKeys={ArrowUp:'north',ArrowLeft:'west',ArrowDown:'south',ArrowRight:'east'}
const arrows=Object.fromEntries(controls.map(c=>[c.id,c.symbol]))
const heading=ref(null),levelHeading=ref(null),rover=ref(null)
const catalog=ref(null),state=ref(null),history=ref([]),solved=ref([]),message=ref(''),error=ref('')
const level=ref('')
const board=computed(()=>state.value?.board)
const levels=computed(()=>catalog.value?.levels??[])
const current=computed(()=>levels.value.find(item=>item.id===level.value))
const nextLevel=computed(()=>levels.value[levels.value.findIndex(item=>item.id===level.value)+1])
const cellData=computed(()=>{
 const b=board.value
 if(!b)return []
 const pieces=new Map(b.pieces.map(p=>[p.cell,p]))
 return Array.from({length:b.width*b.height},(_,i)=>({i,wall:b.walls.includes(i),goal:b.goals.includes(i),piece:pieces.get(i),player:b.player===i}))
})
function locate(i){return 'Row '+(Math.floor(i/board.value.width)+1)+', column '+(i%board.value.width+1)}
function pieceName(p){
 if(!p)return ''
 if(p.kind==='steel')return 'Steel crate'
 if(p.kind==='plastic')return 'Plastic block'
 return (p.pivot?'Pivot magnet':p.fixed?'Fixed magnet':'Sliding magnet')+', plus '+p.facing+', reach '+p.range+(p.range===1?' cell':' cells')
}
function label(cell){
 return [locate(cell.i),cell.player?'Rover':null,cell.wall?'Wall':null,cell.goal?'Socket':null,pieceName(cell.piece)].filter(Boolean).join(', ')
}
function play(newHistory){return props.execute('game.magnet-workshop.replay',{request:{levelId:level.value,inputs:newHistory}})}
async function begin(id,focus=true){
 try{
  const fresh=props.execute('game.magnet-workshop.replay',{request:{levelId:id,inputs:[]}})
  state.value=fresh;level.value=id;history.value=[];message.value='';error.value=''
  if(focus){await nextTick();levelHeading.value?.focus()}
 }catch(e){error.value=e.message}
}
function move(direction,follow=false){
 if(!board.value||board.value.won)return
 if(history.value.length>=catalog.value.maxInputs){message.value='Move limit. Undo a move or restart the level.';return}
 try{
  const attempted=[...history.value,direction],next=play(attempted),last=next.last
  if(!last.accepted){message.value=last.reason==='fixed'?'That magnet is fixed.':last.reason==='occupied'?'No space to push that piece.':'That way is blocked.';return}
  state.value=next;history.value=attempted;error.value=''
  if(next.board.won){
   if(!solved.value.includes(level.value))solved.value=[...solved.value,level.value]
   message.value='Level complete. '+next.board.pushes+(next.board.pushes===1?' push.':' pushes.')
  }else if(last.reason==='push'){
   const {movements,pivots}=last.events
   const parts=[movements.length?movements.length+' '+(movements.length===1?'piece shifted':'pieces shifted'):null,pivots.length?pivots.length+' '+(pivots.length===1?'pivot turned':'pivots turned'):null].filter(Boolean)
   message.value=parts.length?'Pulse: '+parts.join(', ')+'.':'Pushed. The pulse left every piece in place.'
  }else message.value=''
  if(follow)nextTick(()=>{if(next.board.won)levelHeading.value?.focus({preventScroll:true});else rover.value?.focus({preventScroll:true})})
 }catch(e){error.value=e.message}
}
function tap(cell){
 const b=board.value,w=b.width
 const dr=Math.floor(cell.i/w)-Math.floor(b.player/w),dc=(cell.i%w)-(b.player%w)
 if(Math.abs(dr)+Math.abs(dc)===1)move(dr<0?'north':dr>0?'south':dc<0?'west':'east',true)
 else if(!cell.player)message.value=label(cell)+'. To move, tap next to the rover.'
}
function keys(event){
 if(!Object.hasOwn(arrowKeys,event.key)||event.altKey||event.ctrlKey||event.metaKey)return
 event.preventDefault()
 if(!event.repeat)move(arrowKeys[event.key],true)
}
function undo(){
 if(!history.value.length)return
 try{
  const shorter=history.value.slice(0,-1)
  state.value=play(shorter);history.value=shorter;message.value='Last move undone.';error.value=''
  nextTick(()=>rover.value?.focus({preventScroll:true}))
 }catch(e){error.value=e.message}
}
onMounted(()=>{
 try{
  catalog.value=props.execute('game.magnet-workshop.levels')
  begin(catalog.value.levels[0].id,false)
 }catch(e){error.value=e.message}
 heading.value?.focus({preventScroll:true})
})
</script>
<template>
 <section class="workspace-view magnet-workshop" aria-label="Magnet Workshop">
  <header class="page-intro"><h1 ref="heading" tabindex="-1">Magnet Workshop</h1><p>Guide every steel crate onto a diamond socket.</p></header>
  <p v-if="error" role="alert">{{error}}</p>
  <template v-if="board">
   <div class="magnet-level-bar">
    <label>Level
     <select :value="level" @change="begin($event.target.value)">
      <option v-for="(item,index) in levels" :key="item.id" :value="item.id">{{index+1}}. {{item.name}}{{solved.includes(item.id)?' (solved)':''}}</option>
     </select>
    </label>
    <button class="text-button" type="button" @click="emit('done')">Back to Discover</button>
   </div>
   <div class="magnet-layout">
    <div>
     <h2 ref="levelHeading" tabindex="-1">{{current.name}}</h2>
     <p class="magnet-brief">{{current.brief}}</p>
     <div class="magnet-board" :style="{'--magnet-cols':board.width}" role="group" aria-label="Puzzle board" @keydown="keys">
      <template v-for="cell in cellData" :key="cell.i">
       <div v-if="cell.wall" class="magnet-cell magnet-wall" aria-hidden="true"></div>
       <button v-else :ref="cell.player?el=>{rover=el}:undefined" class="magnet-cell" :class="{'magnet-goal':cell.goal,'magnet-player':cell.player}" type="button"
        :tabindex="cell.player?0:-1" :aria-label="label(cell)" @click="tap(cell)">
        <span v-if="cell.goal" class="magnet-socket" aria-hidden="true">◇</span>
        <span v-if="cell.player" class="magnet-piece rover-piece" aria-hidden="true">●</span>
        <span v-else-if="cell.piece?.kind==='magnet'" class="magnet-piece magnet-tile" :class="{'magnet-fixed':cell.piece.fixed}" aria-hidden="true">
         <b>+{{arrows[cell.piece.facing]}}</b><small>{{cell.piece.pivot?'↻ ':''}}{{cell.piece.range}}</small>
        </span>
        <span v-else-if="cell.piece" class="magnet-piece" :class="cell.piece.kind==='steel'?'steel-piece':'plastic-piece'" aria-hidden="true">{{cell.piece.kind==='steel'?'S':'P'}}</span>
       </button>
      </template>
     </div>
     <div class="magnet-controls" aria-label="Move rover">
      <button v-for="control in controls" :key="control.id" class="secondary magnet-direction" :aria-label="'Move '+control.label.toLowerCase()" type="button" :disabled="board.won" @click="move(control.id)">{{control.symbol}}</button>
      <button class="secondary" type="button" :disabled="!history.length" @click="undo">Undo</button>
      <button class="text-button" type="button" :disabled="!history.length" @click="begin(level)">Restart</button>
     </div>
     <p class="magnet-feedback" role="status">{{message}}</p>
     <p class="widget-meta">{{board.moves}} {{board.moves===1?'move':'moves'}} · {{board.pushes}} {{board.pushes===1?'push':'pushes'}}</p>
     <button v-if="board.won&&nextLevel" class="primary" type="button" @click="begin(nextLevel.id)">Next level</button>
    </div>
    <aside class="magnet-notes">
     <p>Use the arrow keys on the board, the direction buttons, or tap a cell next to the rover.</p>
     <details>
      <summary>Pieces and rules</summary>
      <ul>
       <li><b>S</b> Steel crate: either pole can pull it. <b>P</b> Plastic: push it to block a field.</li>
       <li><b>+→</b> The arrow points to the plus pole; the minus pole faces the other way. The number is its reach in cells.</li>
       <li>A dark border marks a fixed magnet. <b>↻</b> Pivot: it turns toward the nearest magnet it can see along a row or column; ties leave it as is.</li>
       <li>Walking does not fire the magnets. A push fires one pulse. Only the first piece on each ray is affected; walls, plastic and other pieces can block rays. Like poles repel, opposite poles attract. Perpendicular magnets don’t pull or repel one another.</li>
       <li>In a pulse pieces can move at most one cell. Competing pulls can cancel. Moving pieces cannot enter a cell that was already occupied or collide at a shared destination.</li>
      </ul>
     </details>
     <details>
      <summary>Read the current board</summary>
      <p>Rover: {{locate(board.player)}}.</p>
      <ul><li v-for="piece in board.pieces" :key="piece.id">{{pieceName(piece)}}: {{locate(piece.cell)}}</li><li v-for="goal in board.goals" :key="goal">Socket: {{locate(goal)}}</li></ul>
     </details>
     <p class="widget-meta">A puzzle, not a test. Nothing is saved to your profile.</p>
    </aside>
   </div>
  </template>
 </section>
</template>
<style scoped>
.magnet-workshop{--magnet-steel:#20685e;--magnet-plastic:#775321;--magnet-red:#a63a51;--magnet-base:#e8e4d8;--magnet-line:#a6a195;--magnet-dark:#415762;}
.magnet-level-bar,.magnet-controls{display:flex;align-items:end;gap:.45rem;flex-wrap:wrap}
.magnet-level-bar{justify-content:space-between;margin:.65rem 0 1rem}
.magnet-level-bar select{max-inline-size:100%}
.magnet-layout{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(12rem,1fr);gap:clamp(.65rem,3vw,2rem);align-items:start}
.magnet-layout h2,.magnet-brief{margin-block:0 .4rem}
.magnet-notes{padding:0 .6rem;line-height:1.55}
.magnet-notes details{margin:.65rem 0}
.magnet-notes summary{cursor:pointer;font-weight:650}
.magnet-notes ul{padding-inline-start:1.3rem}
.magnet-board{display:grid;grid-template-columns:repeat(var(--magnet-cols),minmax(0,1fr));gap:2px;max-inline-size:32rem;padding:3px;border:2px solid var(--magnet-line);border-radius:.6rem;background:var(--magnet-dark)}
.magnet-cell{position:relative;display:grid;place-items:center;min-inline-size:0;min-block-size:0;aspect-ratio:1;padding:0!important;line-height:1;background:var(--magnet-base);color:#18282c;border:0;border-radius:.19rem;font-size:clamp(.72rem,2.4vw,1.1rem);touch-action:manipulation}
button.magnet-cell:focus-visible{outline:3px solid #0673bc;outline-offset:-3px;z-index:1}
.magnet-wall{background:repeating-linear-gradient(135deg,#455a64,#455a64 4px,#394c55 4px,#394c55 7px)}
.magnet-goal{background:#ffdf92}
.magnet-socket{position:absolute;font-size:1.65em;font-weight:750;color:#654712;inset:auto}
.magnet-goal:has(.magnet-piece) .magnet-socket{top:0;left:.12em;font-size:.78em;z-index:1;background:#ffdf92;border-radius:20%}
.magnet-piece{display:grid;place-items:center;min-width:61%;min-height:61%;background:var(--magnet-steel);color:#fff;border-radius:.26em;font-weight:750;line-height:1.08;isolation:isolate}
.rover-piece{background:#123a68;border-radius:50%;min-width:58%;min-height:58%}
.plastic-piece{background:var(--magnet-plastic);border-radius:1em}
.magnet-tile{background:var(--magnet-red);min-width:78%;min-height:75%}
.magnet-tile b{font-size:.87em;white-space:nowrap}.magnet-tile small{font-size:.72em;line-height:1}
.magnet-fixed{border:2px solid #18282c}
.magnet-controls{margin-block-start:.65rem}
.magnet-controls button{min-block-size:44px}
.magnet-direction{min-inline-size:44px}
.magnet-feedback{min-height:1.4em;margin:.4rem 0 0}
@media(max-width:680px){.magnet-layout{grid-template-columns:minmax(0,1fr)}.magnet-notes{padding:0}.magnet-level-bar{gap:.3rem}}
@media(forced-colors:active){.magnet-cell,.magnet-piece{border:1px solid CanvasText}.magnet-wall{background:CanvasText}.magnet-goal{border:2px dashed CanvasText}}
</style>
