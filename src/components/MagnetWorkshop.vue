<script setup>
import {computed,nextTick,onMounted,ref} from 'vue'
import {magnetFieldGeometry} from '../domain/magnet-workshop.js'
const props=defineProps({execute:{type:Function,required:true}})
const emit=defineEmits(['done'])
const controls=[{id:'north',label:'Up',symbol:'↑'},{id:'west',label:'Left',symbol:'←'},{id:'south',label:'Down',symbol:'↓'},{id:'east',label:'Right',symbol:'→'}]
const arrowKeys={ArrowUp:'north',ArrowLeft:'west',ArrowDown:'south',ArrowRight:'east'}
const arrows=Object.fromEntries(controls.map(c=>[c.id,c.symbol]))
const heading=ref(null),levelHeading=ref(null),rover=ref(null)
const stage=ref(null),help=ref(null),fieldVisible=ref(true),pulse=ref(0)
const bearing={east:0,south:90,west:180,north:270}
const catalog=ref(null),state=ref(null),history=ref([]),solved=ref([]),message=ref(''),error=ref('')
const level=ref('')
const sessionCounts=ref({restarts:0,undos:0})
const actionCount=(count,singular,plural)=>count===0?'no '+plural:count+' '+(count===1?singular:plural)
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
const geometry=computed(()=>board.value?magnetFieldGeometry(board.value):[])
const tokens=computed(()=>board.value?[...board.value.pieces,{id:'rover',kind:'rover',cell:board.value.player}]:[])
const innerWalls=computed(()=>board.value?.walls.filter(i=>i>board.value.width&&i<board.value.width*(board.value.height-1)&&i%board.value.width!==0&&i%board.value.width!==board.value.width-1)??[])
const pos=(cell,w)=>[cell%w,Math.floor(cell/w)]
const shortName={steel:'Steel',plastic:'Plastic',magnet:'Magnet'}
function describeSlide(m,board){
 const [x,y]=pos(m.from,board.width),[a,b]=pos(m.to,board.width)
 return (shortName[board.pieces.find(p=>p.id===m.id)?.kind]??'Piece')+' slid '+(a>x?'right':a<x?'left':b>y?'down':'up')
}
function clearBoardAnimation(){stage.value?.querySelectorAll('[data-token],.pole-rotor').forEach(el=>el.getAnimations().forEach(a=>a.cancel()))}
const center=(cell,axis)=>pos(cell,board.value.width)[axis]+.5
function tokensMoved(previous,next){
 if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||stage.value?.closest('[data-motion="reduced"]'))return
 const b=next.board
 for(const token of tokens.value){
  const before=token.id==='rover'?{cell:previous.player}:previous.pieces.find(p=>p.id===token.id)
  const element=stage.value?.querySelector('[data-token="'+token.id+'"]')
  if(!element||!before)continue
  element.getAnimations().forEach(a=>a.cancel())
  const magnetic=next.last.events.movements.find(m=>m.id===token.id)
  const shift=cell=>{const [x,y]=pos(cell,b.width),[a,c]=pos(token.cell,b.width);return 'translate('+((x-a)*100)+'%, '+((y-c)*100)+'%)'}
  const middle=magnetic?.from??token.cell
  if(before.cell!==token.cell||magnetic){
   element.animate([{transform:shift(before.cell)}, {transform:shift(middle),offset:.36}, {transform:shift(token.cell)}],{duration:next.last.reason==='push'?270:115,easing:'ease-out'})
  }
  if(before.facing&&before.facing!==token.facing){
   const delta=((bearing[before.facing]-bearing[token.facing]+540)%360)-180
   element.querySelector('.pole-rotor')?.animate([{rotate:delta+'deg'},{rotate:'0deg'}],{duration:230,easing:'ease-out'})
  }
 }
}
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
async function begin(id,{focus=true,restart=false}={}){
 try{
  const fresh=props.execute('game.magnet-workshop.replay',{request:{levelId:id,inputs:[]}})
  clearBoardAnimation()
  if(id!==level.value)sessionCounts.value={restarts:0,undos:0}
  else if(restart)sessionCounts.value={...sessionCounts.value,restarts:sessionCounts.value.restarts+1}
  state.value=fresh;level.value=id;history.value=[];message.value='';error.value='';pulse.value=0
  if(focus){await nextTick();levelHeading.value?.focus({preventScroll:true})}
 }catch(e){error.value=e.message}
}
function move(direction,follow=false){
 if(!board.value||board.value.won)return
 if(history.value.length>=catalog.value.maxInputs){message.value='Move limit. Undo a move or restart the level.';return}
 try{
  const attempted=[...history.value,direction],next=play(attempted),last=next.last
  if(!last.accepted){message.value=last.reason==='fixed'?'That magnet is fixed.':last.reason==='occupied'?'No space to push that piece.':'That way is blocked.';return}
  const previous=board.value
  state.value=next;history.value=attempted;error.value=''
  if(last.reason==='push')pulse.value++
  nextTick(()=>{if(board.value?.levelId===next.board.levelId&&board.value.moves===next.board.moves)tokensMoved(previous,next)})
  if(next.board.won){
   if(!solved.value.includes(level.value))solved.value=[...solved.value,level.value]
   message.value='Level complete. '+next.board.pushes+(next.board.pushes===1?' push.':' pushes.')
  }else if(last.reason==='push'){
   const {movements,pivots}=last.events
   const parts=[movements.length===1?describeSlide(movements[0],next.board):movements.length?movements.length+' pieces shifted':null,pivots.length===1?'pivot turned '+pivots[0].facing:pivots.length?pivots.length+' pivots turned':null].filter(Boolean)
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
  clearBoardAnimation()
  state.value=play(shorter);history.value=shorter;message.value='Last move undone.';error.value='';pulse.value=0
  sessionCounts.value={...sessionCounts.value,undos:sessionCounts.value.undos+1}
  nextTick(()=>rover.value?.focus({preventScroll:true}))
 }catch(e){error.value=e.message}
}
onMounted(()=>{
 try{
  catalog.value=props.execute('game.magnet-workshop.levels')
  begin(catalog.value.levels[0].id,{focus:false})
 }catch(e){error.value=e.message}
 stage.value?.showModal()
 heading.value?.focus({preventScroll:true})
})
</script>
<template>
 <dialog ref="stage" class="magnet-stage" aria-labelledby="magnet-title" @cancel.prevent="emit('done')">
  <section class="magnet-workshop" aria-label="Magnet Workshop">
   <header class="magnet-header">
    <h1 id="magnet-title" ref="heading" tabindex="-1">Magnet Workshop</h1>
    <div><button type="button" class="secondary" @click="help.showModal()">How to play</button><button type="button" class="text-button" @click="emit('done')">Back to Discover</button></div>
   </header>
   <p v-if="error" role="alert">{{error}}</p>
   <template v-if="board">
    <div class="magnet-guide">
     <label><span class="sr-only">Level</span><select :value="level" @change="begin($event.target.value)">
      <option v-for="(item,index) in levels" :key="item.id" :value="item.id">{{index+1}}. {{item.name}}{{solved.includes(item.id)?' (solved)':''}}</option>
     </select></label>
     <h2 class="sr-only" ref="levelHeading" tabindex="-1">{{current.name}}</h2>
     <p>{{current.brief}}</p>
    </div>
    <div class="magnet-arena">
     <div class="magnet-board" :style="{'--w':board.width,'--h':board.height}" role="group" aria-label="Puzzle board" @keydown="keys">
      <template v-for="cell in cellData" :key="cell.i">
       <div v-if="cell.wall" class="magnet-cell magnet-wall" aria-hidden="true"></div>
       <button v-else :ref="cell.player?el=>{rover=el}:undefined" class="magnet-cell" :class="{'magnet-goal':cell.goal,'magnet-player':cell.player}" type="button"
        :tabindex="cell.player?0:-1" :aria-label="label(cell)" @click="tap(cell)">
        <span v-if="cell.goal" class="magnet-socket" aria-hidden="true">◇</span>
       </button>
      </template>
      <svg v-if="fieldVisible" :key="pulse" class="field-layer" :class="{'field-pulse':pulse>0}" :viewBox="'0 0 '+board.width+' '+board.height" aria-hidden="true">
       <template v-for="ray in geometry" :key="ray.source+ray.pole">
        <line v-if="ray.cells.length" :class="ray.pole" :x1="center(ray.origin,0)" :y1="center(ray.origin,1)" :x2="center(ray.cells.at(-1),0)" :y2="center(ray.cells.at(-1),1)"/>
        <circle v-for="i in ray.cells" :key="i" :class="ray.pole" :cx="center(i,0)" :cy="center(i,1)" r=".078"/>
        <path v-if="ray.blocker==='wall'||ray.blocker==='plastic'" :d="'M '+center(ray.stop,0)+' '+(center(ray.stop,1)-.22)+' l .18 .22 -.18 .22 -.18 -.22 z'" class="field-stop"/>
       </template>
      </svg>
      <div v-for="token in tokens" :key="token.id" :data-token="token.id" class="token" aria-hidden="true"
       :style="{left:((token.cell%board.width)*100/board.width)+'%',top:(Math.floor(token.cell/board.width)*100/board.height)+'%'}">
       <div v-if="token.kind==='magnet'" class="magnet-piece magnet-tile" :class="{'magnet-fixed':token.fixed}">
        <div class="pole-rotor" :style="{'--pole-bearing':bearing[token.facing]+'deg'}"><b>−</b><b>+</b></div>
        <small>{{token.pivot?'↻ ':token.fixed?'▣ ':''}}{{token.range}}</small>
       </div>
       <div v-else class="magnet-piece" :class="token.kind+'-piece'">{{token.kind==='rover'?'●':token.kind==='steel'?'S':'P'}}</div>
      </div>
     </div>
    </div>
    <div class="magnet-panel">
     <div class="magnet-legend"><span>● Rover</span><span>S Steel</span><span>P Plastic</span><span>◇ Socket</span></div>
     <div class="magnet-feedback" role="status">
      <span>{{message||'Tap beside the rover. A push fires the magnets.'}}</span>
      <span v-if="board.won" class="magnet-round-actions">This board: {{actionCount(sessionCounts.restarts,'restart','restarts')}} · {{actionCount(sessionCounts.undos,'undo','undos')}}</span>
     </div>
     <div class="magnet-controls" aria-label="Move rover">
      <button v-for="control in controls" :key="control.id" class="secondary magnet-direction" :aria-label="'Move '+control.label.toLowerCase()" type="button" :disabled="board.won" @click="move(control.id)">{{control.symbol}}</button>
      <button class="secondary" type="button" :disabled="!history.length" @click="undo">Undo</button>
     </div>
     <div class="magnet-tools">
      <span>{{board.won?'Final attempt: ':''}}{{board.moves}} {{board.moves===1?'move':'moves'}} · {{board.pushes}} {{board.pushes===1?'push':'pushes'}}</span>
      <button type="button" class="text-button" :aria-pressed="fieldVisible" @click="fieldVisible=!fieldVisible">Fields</button>
      <button v-if="board.won&&nextLevel" class="primary" type="button" @click="begin(nextLevel.id)">Next level</button>
      <button v-else class="text-button" type="button" @click="begin(level,{restart:true})">Restart</button>
     </div>
    </div>
   </template>
   <dialog ref="help" class="magnet-help" aria-labelledby="magnet-help-title" @cancel.stop>
    <h2 id="magnet-help-title">How to play</h2>
    <p>Get every steel crate onto a diamond socket. Tap a neighboring square or use the arrow controls. Walking does nothing to the magnets; every successful push fires one pulse.</p>
    <p><b>+ and −</b> show the two poles. The number is the maximum reach in either direction. Dots show where the current field reaches; a diamond marks a wall or plastic screen that stops it. Steel is pulled; like poles repel and opposite poles attract. Rotating magnets can turn before the next pulse.</p>
    <p>A piece shifts at most one square per pulse, and only into a free square. Opposing forces can cancel. Fixed magnets cannot be pushed.</p>
    <details v-if="board"><summary>Read the current board</summary>
     <p>{{board.height}} rows by {{board.width}} columns. The outer edge is walled. Rover: {{locate(board.player)}}.</p>
     <ul><li v-for="i in innerWalls" :key="'wall'+i">Wall: {{locate(i)}}</li><li v-for="piece in board.pieces" :key="piece.id">{{pieceName(piece)}}: {{locate(piece.cell)}}</li><li v-for="goal in board.goals" :key="'socket'+goal">Socket: {{locate(goal)}}</li></ul>
    </details>
    <p class="widget-meta">A puzzle, not a test. Nothing is saved to your profile.</p>
    <button type="button" class="primary" @click="help.close()">Return to board</button>
   </dialog>
  </section>
 </dialog>
</template>
<style scoped>
.magnet-stage{margin:0;inset:0;width:100%;height:100%;height:100dvh;max-width:none;max-height:none;box-sizing:border-box;border:0;padding:0;overflow:hidden;background:var(--paper,#f4f4ef);color:var(--ink,#18282c)}
.magnet-stage::backdrop{background:#172b30}
.magnet-workshop{--base:#deddd3;--walls:#364c55;box-sizing:border-box;height:100%;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:.45rem;padding:max(.5rem,env(safe-area-inset-top)) max(.6rem,env(safe-area-inset-right)) max(.5rem,env(safe-area-inset-bottom)) max(.6rem,env(safe-area-inset-left));}
.magnet-header,.magnet-tools,.magnet-controls,.magnet-legend{display:flex;align-items:center;justify-content:center;gap:.32rem;flex-wrap:wrap}
.magnet-header{justify-content:space-between}
.magnet-header>div{display:flex;gap:.25rem}
.magnet-header h1{font-size:clamp(1rem,3vw,1.4rem);line-height:1.2;margin:0}
.magnet-header button,.magnet-controls button,.magnet-tools button{min-height:44px;padding:.25rem .55rem}
.magnet-guide{text-align:center}
.magnet-guide select{max-inline-size:100%;min-height:37px}
.magnet-guide p{font-size:.87rem;line-height:1.25;margin:.28rem 0 0}
.magnet-arena{container-type:size;display:grid;place-items:center;min-height:0}
.magnet-board{position:relative;width:min(100cqw,calc(100cqh * var(--w) / var(--h)),48rem);aspect-ratio:var(--w)/var(--h);display:grid;grid-template-columns:repeat(var(--w),minmax(0,1fr));grid-template-rows:repeat(var(--h),minmax(0,1fr));background:var(--walls);border-radius:.5rem;overflow:hidden;isolation:isolate}
.magnet-cell{position:relative;display:grid;place-items:center;min-inline-size:0;min-block-size:0;margin:1px;padding:0!important;color:#18282c;background:var(--base);border:0;border-radius:.16rem;touch-action:manipulation;font-size:clamp(.65rem,3.8cqh,1.6rem)}
button.magnet-cell:focus-visible{outline:2px solid #0673bc;outline-offset:-2px;z-index:3}
.magnet-wall{background:repeating-linear-gradient(135deg,#405762,#405762 4px,#364c55 4px,#364c55 7px)}
.magnet-goal{background:#ffdf92}.magnet-socket{color:#654712;line-height:1;font-size:1.35em}
.token{position:absolute;width:calc(100% / var(--w));height:calc(100% / var(--h));display:grid;place-items:center;pointer-events:none;z-index:2}
.magnet-piece{display:grid;place-items:center;width:63%;height:63%;color:#fff;border-radius:.28em;font-weight:750;font-size:clamp(.63rem,4cqh,1.6rem);line-height:1}
.rover-piece{background:#123a68;border-radius:50%}.steel-piece{background:#20685e}.plastic-piece{background:#775321;border-radius:1em}
.magnet-tile{position:relative;display:flex;flex-direction:column;justify-content:center;width:87%;height:87%;background:#172b30}
.magnet-fixed{border:2px double white}
.pole-rotor{transform:rotate(var(--pole-bearing));display:flex;align-items:center;justify-content:center;gap:1px;position:absolute;inset:0 12% 13%;font-size:.76em}
.pole-rotor b{transform:rotate(calc(-1 * var(--pole-bearing)));width:50%;max-width:1em;text-align:center;border-radius:2px;background:#075a90}
.pole-rotor b:last-child{background:#ab2844}
.magnet-tile small{position:absolute;bottom:2px;font-size:.57em;line-height:1;color:white}
.field-layer{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
.field-layer line{stroke-width:.05;stroke-dasharray:.115 .13}
.field-layer .plus{stroke:#aa1139;fill:#aa1139}.field-layer .minus{stroke:#005d91;fill:#005d91}
.field-layer circle.plus,.field-layer circle.minus{stroke:none}

.field-layer .field-stop{fill:#fff6bc;stroke:#201503;stroke-width:.055}
.field-pulse{animation:workshop-pulse .33s ease-out}
@keyframes workshop-pulse{0%{opacity:.52}42%{opacity:1;filter:drop-shadow(0 0 4px #fff)}}
.magnet-panel{justify-self:center;width:100%;text-align:center;max-width:35rem;font-size:.83rem}
.magnet-legend{gap:.65rem;line-height:1.15}
.magnet-feedback{margin:.16rem 0;min-height:1.1em;line-height:1.15}
.magnet-round-actions{display:block;font-weight:650}
.magnet-direction{min-width:44px;font-size:1.1rem}
.magnet-tools{gap:.45rem}.magnet-tools button[aria-pressed=true]{background:var(--card,#fbfaf5);border:1px solid var(--line,#d8d5ca);border-radius:.5rem}
.magnet-help{max-width:min(36rem,calc(100% - 1.5rem));max-height:calc(100% - 1.5rem);overflow:auto;border:1px solid #85999a;border-radius:.7rem;padding:1rem;background:var(--paper,#f4f4ef);color:var(--ink,#18282c)}
.magnet-help::backdrop{background:#12272bb8}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (orientation:landscape) and (max-height:540px){
 .magnet-workshop{grid-template-columns:minmax(0,1fr) minmax(16rem,37%);grid-template-rows:auto auto minmax(0,1fr)}
 .magnet-header{grid-column:1/-1}
 .magnet-arena{grid-row:2/4;grid-column:1}
 .magnet-guide{grid-row:2;grid-column:2}
 .magnet-panel{grid-row:3;grid-column:2;align-self:start}
 .magnet-tools{display:grid;grid-template-columns:minmax(0,1fr) auto auto}
 .magnet-guide label{display:block}
 .magnet-guide select{margin:0}
}
@media (prefers-reduced-motion:reduce){.field-pulse{animation:none}}
@media (forced-colors:active){.magnet-cell,.magnet-piece{border:1px solid CanvasText}.magnet-wall{background:CanvasText}.magnet-goal{border:2px dashed CanvasText}}
</style>
