import {ANCHORS} from './longitudinal-programme.js';
import {validResponseAdministration} from './response-speed.js';
export const START_MARKER_VERSION='anchor-start.1';
const keys=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const text=v=>typeof v==='string'&&v.length>0;
const iso=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
const key=r=>JSON.stringify([r.kind,r.id]);
const adminEqual=(a,b)=>a&&b&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&a[k]===b[k]);
export function isAnchorStart(r){
 if(!keys(r,['schemaVersion','id','kind','variantId','version','startedAt','administration'])||r.schemaVersion!==START_MARKER_VERSION||!text(r.id)||!iso(r.startedAt)||!ANCHORS.some(a=>a.kind===r.kind&&a.id===r.variantId&&a.version===r.version))return false;
 const a=r.administration;
 return r.kind==='response'?validResponseAdministration(a):keys(a,['renderer','responseMethod'])&&text(a.renderer)&&a.renderer.length<=100&&['keyboard','touch','mouse','mixed','other','not_reported'].includes(a.responseMethod);
}
export function rawAnchorStarts(profile){
 const raw=profile?.rawProfile??profile??{};
 return Object.hasOwn(raw,'anchorExposureStarts')?raw.anchorExposureStarts:[];
}
export function loadAnchorStarts(profile){
 const raw=rawAnchorStarts(profile);if(!Array.isArray(raw))return [];
 const counts=new Map();
 for(const r of raw)if(r&&text(r.kind)&&text(r.id))counts.set(key(r),(counts.get(key(r))||0)+1);
 return raw.filter(r=>isAnchorStart(r)&&counts.get(key(r))===1);
}
export function makeAnchorStart({id,kind,variantId,version,startedAt,administration}){
 const r={schemaVersion:START_MARKER_VERSION,id,kind,variantId,version,startedAt,administration:structuredClone(administration)};
 if(!isAnchorStart(r))throw Error('Invalid or unsupported anchor start');
 return r;
}
export function appendAnchorStart(profile,marker){
 const raw=rawAnchorStarts(profile),valid=loadAnchorStarts(profile);
 if(!Array.isArray(raw)||valid.length!==raw.length)throw Error('Start marker storage contains excluded records; export or explicitly clear first');
 if(!isAnchorStart(marker)||valid.some(r=>key(r)===key(marker)))throw Error('Invalid or duplicate anchor start marker');
 return [...raw,structuredClone(marker)];
}
export function reviewAnchorStarts(profile,savedEntries){
 const raw=rawAnchorStarts(profile),valid=loadAnchorStarts(profile);
 const starts=valid.map(r=>({...structuredClone(r),resultStatus:savedEntries.some(s=>s.kind===r.kind&&s.recordId===r.id&&s.version===r.version&&s.variantId===r.variantId&&s.startedAt===r.startedAt&&adminEqual(s.administration,r.administration))?'saved_result_available':'no_matching_saved_result'})).sort((a,b)=>a.startedAt.localeCompare(b.startedAt)||key(a).localeCompare(key(b)));
 return {starts,excludedStartCount:Array.isArray(raw)?raw.length-valid.length:null};
}
