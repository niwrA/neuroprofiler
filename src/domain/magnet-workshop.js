// Deterministic, untimed puzzle semantics. No browser, profile, or clock.
export const RULESET='magnet-workshop.v1';
export const MAX_INPUTS=400;
const directions={north:[-1,0],east:[0,1],south:[1,0],west:[0,-1]};
const opposite={north:'south',south:'north',west:'east',east:'west'};
const axes={north:'vertical',south:'vertical',west:'horizontal',east:'horizontal'};
const levels=[
 {id:'the-loading-bay',name:'The loading bay',brief:'Push the steel crate onto the diamond socket. You can only push, never pull.',grid:['######','#....#','#@o*.#','#....#','######']},
 {id:'around-the-corner',name:'Around the corner',brief:'A crate cannot turn a corner on its own. Walk around it and push from a new side.',grid:['#######','#.....#','#@o#..#','#...*.#','#######']},
 {id:'one-cell-field',name:'First pulse',brief:'The fixed magnet can pull the crate across an empty cell. Trigger a pulse by pushing the plastic block.',grid:['#######','#@p...#','#o*M..#','#.....#','#######']},
 {id:'the-long-reach',name:'The long reach',brief:'The bolted magnet reaches three cells. Set up a screen to protect the crate at the right moment.',grid:['########','#......#','#@..p..#','#..o*.L#','#......#','########']},
 {id:'pulse-twice',name:'Pulse twice',brief:'The crate is two cells from its socket. A pulse pulls it just one cell at a time.',grid:['########','#@p....#','#o.*L..#','#......#','########']},
 {id:'like-poles',name:'Like poles',brief:'The two plus poles face each other. Watch what happens to the sliding magnet on your first push, then see what the next pulse does.',grid:['########','#@p....#','#o*.mW.#','#......#','########']},
 {id:'turning-point',name:'Turning point',brief:'The pivot turns to face the nearest magnet it can see. Moving the slider changes which path the pivot can pull along.',grid:['########','#...*@p#','#o....E#','#..r.m.#','#..#...#','########']},
 {id:'screen-door',name:'Screen door',brief:'Plastic stops a field. Move the screen when it helps, not just wherever there is space.',grid:['#######','##r..##','#..@p.#','#.*...#','#o..L.#','#######']},
 {id:'the-switchyard',name:'The switchyard',brief:'Two steel crates, one pivot and competing poles. Set up both sockets before your final pulse.',grid:['########','#...@..#','#.r...L#','##o..m.#','#..*...#','#*.o.pW#','########']}
];
const glyph={
 'o':{kind:'steel'},'p':{kind:'plastic'},
 'm':{kind:'magnet',facing:'east',range:2},'n':{kind:'magnet',facing:'north',range:2},
 'E':{kind:'magnet',facing:'east',range:1,fixed:true},'W':{kind:'magnet',facing:'west',range:1,fixed:true},
 'M':{kind:'magnet',facing:'east',range:2,fixed:true},'L':{kind:'magnet',facing:'east',range:3,fixed:true},'r':{kind:'magnet',facing:'south',range:3,fixed:true,pivot:true},
};
const index=(r,c,w)=>r*w+c;
const rc=(cell,w)=>[Math.floor(cell/w),cell%w];
const advance=(cell,dir,w,h,n=1)=>{
 const [r,c]=rc(cell,w),[dr,dc]=directions[dir],rr=r+n*dr,cc=c+n*dc;
 return rr>=0&&rr<h&&cc>=0&&cc<w?index(rr,cc,w):-1;
};
const levelById=Object.fromEntries(levels.map(l=>[l.id,l]));
export function listMagnetLevels(){
 return {ruleset:RULESET,maxInputs:MAX_INPUTS,levels:levels.map(({id,name,brief})=>({id,name,brief}))};
}
export function initialMagnetBoard(id){
 if(typeof id!=='string'||!Object.hasOwn(levelById,id))throw RangeError('Unknown Magnet Workshop level.');
 const {grid}=levelById[id],width=grid[0].length,height=grid.length;
 const pieces=[],walls=[],goals=[];let player=-1;
 grid.join('').split('').forEach((ch,cell)=>{
  if(ch==='#')walls.push(cell);
  else if(ch==='*')goals.push(cell);
  else if(ch==='@')player=cell;
  else if(Object.hasOwn(glyph,ch))pieces.push({id:'piece-'+(pieces.length+1),cell,...glyph[ch]});
 });
 return {levelId:id,width,height,walls,goals,player,pieces,moves:0,pushes:0,won:false};
}
const pieceAt=(pieces,cell)=>pieces.find(p=>p.cell===cell);
// Renderer and simulation share traversal, so visible reach and blocking agree.
function traceRay(source,dir,board,pieces){
 const cells=[];
 for(let n=1;n<=source.range;n++){
  const cell=advance(source.cell,dir,board.width,board.height,n);
  if(cell<0||board.walls.includes(cell))return {cells,wall:cell<0?null:cell,hit:null};
  cells.push(cell);
  const piece=pieceAt(pieces,cell);
  if(piece)return {cells,wall:null,hit:{piece,n}};
 }
 return {cells,wall:null,hit:null};
}
const firstOnRay=(source,dir,board,pieces)=>traceRay(source,dir,board,pieces).hit;
const poleRays=source=>[[source.facing,'plus'],[opposite[source.facing],'minus']];
/** Visible geometry of the current positions, not a forecast of the next push. */
export function magnetFieldGeometry(board){
 return board.pieces.filter(p=>p.kind==='magnet').flatMap(source=>poleRays(source).map(([direction,pole])=>{
  const {cells,wall,hit}=traceRay(source,direction,board,board.pieces);
  return {source:source.id,origin:source.cell,direction,pole,cells,stop:hit?.piece.cell??wall,blocker:hit?.piece.kind??(wall!==null?'wall':null)};
 }));
}
function pivotMagnets(board,pieces){
 return pieces.map(piece=>{
  if(!piece.pivot)return piece;
  const found=Object.keys(directions).flatMap(dir=>{
   const hit=firstOnRay(piece,dir,board,pieces);
   return hit?.piece.kind==='magnet'?[{dir,n:hit.n}]:[];
  }).sort((a,b)=>a.n-b.n);
  if(!found.length||found[1]?.n===found[0].n||found[0].dir===piece.facing)return piece;
  return {...piece,facing:found[0].dir};
 });
}
export function pulseMagnetBoard(board){
 const pieces=pivotMagnets(board,board.pieces);
 const pivots=pieces.flatMap((p,i)=>board.pieces[i].facing!==p.facing?[{id:p.id,facing:p.facing}]:[]);
 const forces=new Map();
 for(const source of pieces.filter(p=>p.kind==='magnet')){
  for(const [ray,pole] of poleRays(source)){
   const hit=firstOnRay(source,ray,board,pieces);
   if(!hit||hit.piece.fixed||hit.piece.kind==='plastic')continue;
   const receiver=hit.piece;
   let pull=true;
   if(receiver.kind==='magnet'){
    if(axes[receiver.facing]!==axes[ray])continue;
    const receiverPole=receiver.facing===opposite[ray]?'plus':'minus';
    pull=receiverPole!==pole;
   }
   const [dr,dc]=directions[pull?opposite[ray]:ray];
   const [r,c]=forces.get(receiver.id)??[0,0];
   forces.set(receiver.id,[r+dr,c+dc]);
  }
 }
 const proposals=new Map();
 for(const p of pieces){
  const [r,c]=forces.get(p.id)??[0,0];
  if(Math.abs(r)===Math.abs(c))continue;
  const dir=Math.abs(r)>Math.abs(c)?r<0?'north':'south':c<0?'west':'east';
  const to=advance(p.cell,dir,board.width,board.height);
  if(to<0||to===board.player||board.walls.includes(to)||pieceAt(pieces,to))continue;
  if(!proposals.has(to))proposals.set(to,[]);
  proposals.get(to).push(p);
 }
 const movements=[...proposals].flatMap(([to,entries])=>entries.length===1?[{id:entries[0].id,from:entries[0].cell,to}]:[]);
 const moved=new Map(movements.map(m=>[m.id,m.to]));
 return {...board,pieces:pieces.map(p=>moved.has(p.id)?{...p,cell:moved.get(p.id)}:p),events:{pivots,movements}};
}
export function stepMagnetBoard(board,dir){
 if(!Object.hasOwn(directions,dir))throw RangeError('Invalid direction.');
 if(board.won)return {board,accepted:false,reason:'level-complete',events:{pivots:[],movements:[]}};
 const {width:w,height:h}=board,player=advance(board.player,dir,w,h);
 const blocked=reason=>({board,accepted:false,reason,events:{pivots:[],movements:[]}});
 if(player<0||board.walls.includes(player))return blocked('wall');
 const piece=pieceAt(board.pieces,player);
 if(!piece)return {board:{...board,player,moves:board.moves+1},accepted:true,reason:'walk',events:{pivots:[],movements:[]}};
 const destination=advance(player,dir,w,h);
 if(piece.fixed)return blocked('fixed');
 if(destination<0||board.walls.includes(destination)||pieceAt(board.pieces,destination))return blocked('occupied');
 const {events,...next}=pulseMagnetBoard({...board,player,moves:board.moves+1,pushes:board.pushes+1,pieces:board.pieces.map(p=>p.id===piece.id?{...p,cell:destination}:p)});
 const won=next.goals.every(cell=>pieceAt(next.pieces,cell)?.kind==='steel');
 return {board:{...next,won},accepted:true,reason:'push',events};
}
export function replayMagnetLevel(levelId,inputs){
 if(!Array.isArray(inputs)||inputs.length>MAX_INPUTS||Array.from(inputs).some(d=>typeof d!=='string'||!Object.hasOwn(directions,d)))throw RangeError('Invalid Magnet Workshop move history.');
 let board=initialMagnetBoard(levelId),last=null;
 for(const direction of inputs){const {board:next,...result}=stepMagnetBoard(board,direction);board=next;last=result;}
 return {ruleset:RULESET,board,last};
}
