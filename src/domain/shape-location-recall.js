// Shape/location recall is separate from location-only Memory Garden.
const SHAPES=Object.freeze(['circle','square','triangle','diamond']);
const PIXELS=Object.freeze([
 {id:'kite',cells:[[2,'circle'],[6,'circle'],[8,'square'],[10,'circle'],[12,'square'],[14,'circle'],[17,'square'],[22,'square']]},
 {id:'sail',cells:[[2,'circle'],[6,'circle'],[7,'square'],[10,'circle'],[11,'circle'],[12,'square'],[21,'square'],[22,'square']]},
 {id:'bridge',cells:[[6,'square'],[7,'square'],[8,'square'],[10,'circle'],[14,'circle'],[16,'circle'],[18,'circle'],[22,'square']]}
]);
const exact=(value,keys)=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
const int=(value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
const configs=Object.freeze({
 scattered:Object.freeze({grids:Object.freeze([4,5,6]),loads:Object.freeze([4,6,8,10,12]),palettes:Object.freeze([2,3,4]),exposures:Object.freeze([2500,4000,6000,8000]),revision:'np.shape-location.scattered.1'}),
 pixels:Object.freeze({grids:Object.freeze([5]),loads:Object.freeze([8]),palettes:Object.freeze([2]),exposures:Object.freeze([2500,4000,6000,8000]),revision:'np.shape-location.pixels.1'})
});
export function describeShapeRecall(){
 return {shapes:[...SHAPES],variants:Object.entries(configs).map(([id,v])=>({id,grids:[...v.grids],loads:[...v.loads],palettes:[...v.palettes],exposures:[...v.exposures],revision:v.revision}))};
}
function randomIndex(seed){
 let went=seed>>>0;
 const draw=()=>{
  went=(went+0x9e3779b9)>>>0;
  let x=went;
  x=Math.imul(x^(x>>>16),0x85ebca6b);
  x=Math.imul(x^(x>>>13),0xc2b2ae35);
  return (x^(x>>>16))>>>0;
 };
 return bound=>{
  const limit=0x100000000-(0x100000000%bound);
  let sample;do{sample=draw()}while(sample>=limit);
  return sample%bound;
 };
}
function shuffle(values,next){
 for(let i=values.length-1;i>0;i--){const j=next(i+1);[values[i],values[j]]=[values[j],values[i]]}
 return values;
}
function transformPixel(cell,orientation){
 let row=Math.floor(cell/5),col=cell%5;
 if(orientation>=4) col=4-col;
 for(let i=0;i<orientation%4;i++)[row,col]=[col,4-row];
 return row*5+col;
}
export function generateShapeRecall(request){
 if(!exact(request,['variant','gridSize','pieceCount','shapeCount','exposureMs','seed'])||
    typeof request.variant!=='string'||!Object.hasOwn(configs,request.variant)||!int(request.seed,0,0xffffffff)) throw RangeError('Invalid shape recall settings.');
 const spec=configs[request.variant];
 if(!spec.grids.includes(request.gridSize)||!spec.loads.includes(request.pieceCount)||!spec.palettes.includes(request.shapeCount)||!spec.exposures.includes(request.exposureMs)) throw RangeError('Invalid shape recall settings.');
 const {gridSize,pieceCount,shapeCount,seed}=request;
 let patternId=null,orientation=null,targets;
 if(request.variant==='pixels'){
  const art=PIXELS[seed%PIXELS.length];
  orientation=Math.floor(seed/PIXELS.length)%8;
  patternId=art.id;
  targets=art.cells.map(([cell,shape])=>({cell:transformPixel(cell,orientation),shape}));
 }else{
  const indices=shuffle(Array.from({length:gridSize**2},(_,i)=>i),randomIndex(seed));
  const order=randomIndex(seed^0x51ed270b);
  const offset=order(shapeCount);
  const shapes=shuffle(Array.from({length:pieceCount},(_,i)=>SHAPES[(i+offset)%shapeCount]),order);
  targets=indices.slice(0,pieceCount).map((cell,i)=>({cell,shape:shapes[i]}));
 }
 return {settings:{...request},protocolRevision:spec.revision,patternId,orientation,targets:targets.sort((a,b)=>a.cell-b.cell)};
}
export function scoreShapeRecall(attempt){
 if(!exact(attempt,['settings','placements']))throw RangeError('Invalid shape recall response.');
 const challenge=generateShapeRecall(attempt.settings);
 const {gridSize,shapeCount,pieceCount}=challenge.settings;
 const placements=attempt.placements;
 const seen=new Set(),allowed=SHAPES.slice(0,shapeCount);
 if(!Array.isArray(placements)||placements.length>gridSize**2)throw RangeError('Invalid shape recall response.');
 for(const item of placements){
  if(!exact(item,['cell','shape'])||!int(item.cell,0,gridSize**2-1)||!allowed.includes(item.shape)||seen.has(item.cell))throw RangeError('Invalid shape recall response.');
  seen.add(item.cell);
 }
 const targets=new Map(challenge.targets.map(({cell,shape})=>[cell,shape]));
 const mistakes=new Map();
 let locations=0,matches=0;
 for(const {cell,shape} of placements){
  const wanted=targets.get(cell);
  if(!wanted)continue;
  locations++;
  if(wanted===shape){matches++;continue}
  const key=wanted+':'+shape;
  mistakes.set(key,(mistakes.get(key)??0)+1);
 }
 let reciprocalPairs=0;
 for(let i=0;i<allowed.length;i++)for(let j=i+1;j<allowed.length;j++){
  const a=allowed[i],b=allowed[j];
  reciprocalPairs+=Math.min(mistakes.get(a+':'+b)??0,mistakes.get(b+':'+a)??0);
 }
 const substitutions=locations-matches;
 return {variant:challenge.settings.variant,protocolRevision:challenge.protocolRevision,patternId:challenge.patternId,orientation:challenge.orientation,targets:pieceCount,locations,matches,substitutions,reciprocalPairs,otherSubstitutions:substitutions-2*reciprocalPairs,extras:placements.length-locations,omissions:pieceCount-locations};
}

/** UI-agnostic phase guard. Only the presentation and final review contain targets.
 * The clock deciding when conceal() is called is deliberately outside this module.
 */
export function createShapeRecallSession(execute){
 let phase='setup',challenge=null,outcome=null,tool=null;
 const placements=new Map();
 const fail=()=>{throw RangeError('That action is not available in this phase.')};
 const snapshot=()=>{
  const base={phase};
  if(!challenge)return base;
  const {seed,...settings}=challenge.settings;
  const cells=[...placements].sort(([a],[b])=>a-b).map(([cell,shape])=>({cell,shape}));
  const projection={...base,settings,tool,placements:cells};
  if(phase==='show'||phase==='result')projection.targets=challenge.targets.map(item=>({...item}));
  if(phase==='result')projection.outcome={...outcome};
  return projection;
 };
 return {
  snapshot,
  start(settings){
   if(phase!=='setup')fail();
   challenge=execute('game.shape-location.generate',{settings});
   phase='show';
   return snapshot();
  },
  conceal(){
   if(phase!=='show')fail();
   phase='recall';
   return snapshot();
  },
  select(shape){
   if(phase!=='recall'||!(shape==='erase'||SHAPES.slice(0,challenge.settings.shapeCount).includes(shape)))fail();
   tool=shape;
   return snapshot();
  },
  place(cell){
   if(phase!=='recall'||!int(cell,0,challenge.settings.gridSize**2-1)||tool===null)fail();
   if(tool==='erase')placements.delete(cell);
   else placements.set(cell,tool);
   return snapshot();
  },
  finish(){
   if(phase!=='recall')fail();
   outcome=execute('game.shape-location.score',{attempt:{settings:challenge.settings,placements:snapshot().placements}});
   phase='result';
   return snapshot();
  },
  reset(){
   phase='setup';challenge=null;outcome=null;tool=null;placements.clear();
   return snapshot();
  }
 };
}
