/** Local user-selected presentation settings, separate from measurement data. */
export const DASHBOARD_VERSION=1;
export const LAYOUTS=Object.freeze([
 {id:'balanced',label:'Balanced',description:'A modular overview with observations and questions side by side.',order:['latest','timeline','experiences','plans','questions','summary'],presentation:'cards'},
 {id:'analytical',label:'Analytical',description:'Time series and detailed counts first, in a compact workspace.',order:['timeline','summary','latest','questions','experiences','plans'],presentation:'analysis'},
 {id:'calm',label:'Calm',description:'One spacious section at a time, with fewer visual elements.',order:['latest','plans','experiences','questions','timeline','summary'],presentation:'stack'},
 {id:'reflective',label:'Reflective',description:'Recent experiences and questions first, in a text-led journal.',order:['experiences','questions','latest','plans','timeline','summary'],presentation:'journal'},
].map(p=>Object.freeze({...p,order:Object.freeze(p.order)})));
const ids=Object.freeze(['latest','timeline','experiences','questions','plans','summary']);
export function defaultDashboardPreferences(layout='balanced'){
 const preset=LAYOUTS.find(p=>p.id===layout)||LAYOUTS[0];
 return {version:DASHBOARD_VERSION,layout:preset.id,density:preset.id==='analytical'?'compact':'comfortable',order:[...preset.order],hidden:[],timelineView:preset.id==='calm'||preset.id==='reflective'?'list':'plot'};
}
export function normalizeDashboardPreferences(value){
 if(!value||value.version!==DASHBOARD_VERSION)return defaultDashboardPreferences();
 const result=defaultDashboardPreferences(value.layout);
 if(['comfortable','compact'].includes(value.density))result.density=value.density;
 if(['list','plot'].includes(value.timelineView))result.timelineView=value.timelineView;
 if(Array.isArray(value.order)){
  const order=[...new Set(value.order.filter(id=>ids.includes(id)))];
  result.order=[...order,...result.order.filter(id=>!order.includes(id))];
 }
 if(value.welcomeDismissed===true)result.welcomeDismissed=true;
 if(Array.isArray(value.hidden))result.hidden=[...new Set(value.hidden.filter(id=>ids.includes(id)))];
 return result;
}
