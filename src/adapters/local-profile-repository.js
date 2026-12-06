/** Storage adapter. Browser storage is injected; no UI dependency. */
const KEY='neuroprofile-profiles-v01',LEGACY='neuroprofile-v01';
export function createLocalProfileRepository(storage){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw TypeError('Storage port required');
 return {
  read(){const raw=storage.getItem(KEY);return raw===null?null:JSON.parse(raw)},
  readLegacy(){const raw=storage.getItem(LEGACY);return raw===null?null:JSON.parse(raw)},
  write(collection){storage.setItem(KEY,JSON.stringify(collection))},
  removeLegacy(){storage.removeItem(LEGACY)},
 };
}
