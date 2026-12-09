/** Actual start-time provenance. No device/location access, schedule inference or scoring. */
export const TEMPORAL_VERSION='task-temporal.1';
export const MAX_AWAKE_MINUTES=10080;
const keys=(v,k)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===k.length&&k.every(x=>Object.hasOwn(v,x));
const iso=t=>typeof t==='string'&&Number.isFinite(Date.parse(t))&&new Date(t).toISOString()===t;
const zoneId=z=>typeof z==='string'&&z.length<=100&&/^[A-Za-z][A-Za-z0-9_+\-]*(?:\/[A-Za-z0-9_+\-]+)*$/.test(z);
const awake=v=>v===null||Number.isInteger(v)&&v>=0&&v<=MAX_AWAKE_MINUTES;
const validOffset=v=>Number.isInteger(v)&&v>=-840&&v<=840;
const localAt=(utc,offset)=>new Date(Date.parse(utc)+offset*60000).toISOString().slice(0,16);
export function captureTemporalContext(request,startedAt){
 if(!iso(startedAt)||!keys(request,['zone','minutesSinceWaking'])||!awake(request.minutesSinceWaking)||!(request.zone===null||zoneId(request.zone)))throw Error('Invalid optional task time context');
 const {zone,minutesSinceWaking}=request;
 if(zone===null&&minutesSinceWaking===null)return null;
 let offsetMinutes=null,localDateTime=null;
 if(zone!==null){
  let parts;
  try{
   const formatter=new Intl.DateTimeFormat('en-GB',{timeZone:zone,calendar:'gregory',numberingSystem:'latn',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
   parts=Object.fromEntries(formatter.formatToParts(new Date(startedAt)).map(p=>[p.type,p.value]));
  }catch{throw Error('Unsupported reported timezone')}
  const civil=parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute+':'+parts.second+'Z';
  offsetMinutes=(Date.parse(civil)-Math.floor(Date.parse(startedAt)/1000)*1000)/60000;
  if(!validOffset(offsetMinutes))throw Error('Unsupported timezone offset');
  localDateTime=localAt(startedAt,offsetMinutes);
 }
 return {version:TEMPORAL_VERSION,zone,offsetMinutes,localDateTime,minutesSinceWaking};
}
export function isTemporalContext(c,startedAt){
 try{
  if(!iso(startedAt)||!keys(c,['version','zone','offsetMinutes','localDateTime','minutesSinceWaking'])||c.version!==TEMPORAL_VERSION||!awake(c.minutesSinceWaking))return false;
  if(c.zone===null)return c.offsetMinutes===null&&c.localDateTime===null&&c.minutesSinceWaking!==null;
  // Do not re-resolve historical offsets using a possibly changed timezone database.
  return zoneId(c.zone)&&validOffset(c.offsetMinutes)&&c.localDateTime===localAt(startedAt,c.offsetMinutes);
 }catch{return false}
}
export function temporalContextView(record){
 if(!Object.hasOwn(record,'temporalContext'))return {status:'not_reported',context:null};
 if(!isTemporalContext(record.temporalContext,record.startedAt))return {status:'invalid',context:null};
 return {status:'recorded',context:structuredClone(record.temporalContext)};
}
