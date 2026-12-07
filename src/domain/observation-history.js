/** Resolve descriptive records before setting/date filters. Leave original storage untouched. */
const canonical=value=>value!==null&&typeof value==='object'
 ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])]))
 :value;

export function inspectObservationHistory(raw,isValid,normalize){
 const byId=new Map(),conflicts=new Set();
 for(const entry of Array.isArray(raw)?raw:[]){
  if(!isValid(entry))continue;
  const row=normalize(entry),signature=JSON.stringify(canonical(row)),previous=byId.get(row.id);
  if(!previous)byId.set(row.id,{row,signature});
  else if(previous.signature!==signature)conflicts.add(row.id);
 }
 return {records:[...byId.values()].filter(({row})=>!conflicts.has(row.id)).map(({row})=>row),conflictingIds:conflicts.size};
}
