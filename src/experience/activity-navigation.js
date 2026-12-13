/** Presentation guard only. Session lifecycle and persistence remain in their existing capabilities. */
export function createActivityRegistry(){
 const entries=new Set();
 return Object.freeze({
  register(read){if(typeof read!=='function')throw TypeError('Activity reader required');entries.add(read);return ()=>entries.delete(read)},
  current(){for(const read of entries){const value=read();if(value)return value}return null}
 });
}
export function activityNavigationMessage(activity){
 if(!activity)return '';
 return activity.kind==='task'?'Finish or discard your current activity before leaving. Your unfinished answers have not been saved.':'Save or cancel your unfinished '+activity.label+' before leaving.';
}
