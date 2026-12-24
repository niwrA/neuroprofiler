/** Storage adapter. Browser storage is injected; no UI dependency. */
export const LOCAL_PROFILE_STORAGE_KEY='neuroprofile-profiles-v01';
const KEY=LOCAL_PROFILE_STORAGE_KEY,LEGACY='neuroprofile-v01';
export function createLocalProfileRepository(storage){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw TypeError('Storage port required');
 let expected;
 return {
  read(){const raw=storage.getItem(KEY);expected=raw;return raw===null?null:JSON.parse(raw)},
  // Capture the bytes observed by this workspace, without reading/rebinding the write fence.
  // The returned check is read-only and stays bound to its capture even if another caller reads.
  captureFreshness(){
   const captured=expected;
   return ()=>{
    let actual;
    try{actual=storage.getItem(KEY)}catch{throw Error('Local workspace could not be checked. Reload this page before exporting; no file was created.');}
    if(captured===undefined||actual!==captured)throw Error('Local workspace changed in another tab. Reload this page before exporting; no file was created.');
   };
  },
  readLegacy(){const raw=storage.getItem(LEGACY);return raw===null?null:JSON.parse(raw)},
  write(collection){
   if(expected!==undefined&&storage.getItem(KEY)!==expected)throw Error('Local workspace changed in another tab. Reload before saving.');
   const next=JSON.stringify(collection);storage.setItem(KEY,next);expected=next;
  },
  removeLegacy(){storage.removeItem(LEGACY)},
 };
}
