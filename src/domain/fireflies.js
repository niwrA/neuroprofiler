/** Original visual go/withhold challenge. Pure generation and first-response classification. */
const exact=(x,keys)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const windows=[800,1200,1800,2500];
export function generateFireflies(settings){
 if(!exact(settings,['seed','targetCount','windowMs','size'])||!Number.isInteger(settings.seed)||settings.seed<0||settings.seed>4294967295||![4,6,8].includes(settings.targetCount)||!windows.includes(settings.windowMs)||!['standard','large'].includes(settings.size))throw RangeError('Invalid Fireflies settings');
 let state=settings.seed;
 const draw=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state>>>16};
 const targets=Array.from({length:12},(_,i)=>i<settings.targetCount);
 for(let i=11;i>0;i--){const j=draw()%(i+1);[targets[i],targets[j]]=[targets[j],targets[i]]}
 return {settings:{...settings},protocolRevision:'fireflies.visual.1',generatorRevision:'fireflies.shuffle.1',trials:targets.map(target=>({target,waitMs:600+draw()%501}))};
}
export function classifyFirefly(request){
 if(!exact(request,['target','windowMs','firstResponse'])||typeof request.target!=='boolean'||!windows.includes(request.windowMs))throw RangeError('Invalid Fireflies response');
 const {target,windowMs,firstResponse:r}=request;
 if(r===null)return {target,response:'none',latencyMs:null};
 if(!exact(r,['phase','elapsedMs'])||!['waiting','signal'].includes(r.phase)||typeof r.elapsedMs!=='number'||!Number.isFinite(r.elapsedMs)||r.elapsedMs<0)throw RangeError('Invalid response timing');
 if(r.phase==='waiting')return {target,response:'early',latencyMs:null};
 if(r.elapsedMs>windowMs)return {target,response:'late',latencyMs:null};
 return {target,response:'correct-window',latencyMs:r.elapsedMs};
}
