/** Explicit interaction preferences. Never infer them from measurement data. */
export const INTERACTION_VERSION=1;
export const defaultInteractionPreferences=()=>({version:INTERACTION_VERSION,textSize:'standard',readingFont:'default',contrast:'standard',motion:'system',charts:'visual'});
const allowed={textSize:['standard','large','larger'],readingFont:['default','plain'],contrast:['standard','strong'],motion:['system','reduced'],charts:['visual','text']};
export function normalizeInteractionPreferences(input){
 const result=defaultInteractionPreferences();
 if(input?.version!==INTERACTION_VERSION)return result;
 for(const [key,values] of Object.entries(allowed))if(values.includes(input[key]))result[key]=input[key];
 return result;
}
export function validateInteractionPreferences(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||input.version!==INTERACTION_VERSION||Object.keys(input).some(k=>k!=='version'&&!Object.hasOwn(allowed,k)))throw TypeError('Invalid interaction preferences');
 for(const [key,values] of Object.entries(allowed))if(!values.includes(input[key]))throw RangeError('Invalid preference: '+key);
 return normalizeInteractionPreferences(input);
}
