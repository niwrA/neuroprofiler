/** Storage adapter. Browser storage is injected; no UI dependency. */
const KEY='neuroprofile-profiles-v01',LEGACY='neuroprofile-v01';
export function createLocalProfileRepository(storage){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw TypeError('Storage port required');
 let expected;
 return {
  read(){const raw=storage.getItem(KEY);expected=raw;return raw===null?null:JSON.parse(raw)},
  readLegacy(){const raw=storage.getItem(LEGACY);return raw===null?null:JSON.parse(raw)},
  write(collection){
   if(expected!==undefined&&storage.getItem(KEY)!==expected)throw Error('Local workspace changed in another tab. Reload before saving.');
   const next=JSON.stringify(collection);storage.setItem(KEY,next);expected=next;
  },
  removeLegacy(){storage.removeItem(LEGACY)},
 };
}
