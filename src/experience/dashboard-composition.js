/** Presentation preferences are separate from personality/self-report data. */
export const DASHBOARD_VERSION=1;
export const DASHBOARD_WIDGETS=Object.freeze([
 {id:'latest',title:'Latest recorded moment',capability:'observation.latest',action:'observe.moment'},
 {id:'timeline',title:'Energy over time',capability:'observation.timeline',action:'observe.moment'},
 {id:'experiences',title:'Recent experiences',capability:'experience.recent',action:'observe.facet'},
 {id:'questions',title:'Possible explanations',capability:'model.questions',action:'understand.model'},
 {id:'plans',title:'My observation plans',capability:'research.plans',action:'research.plans'},
 {id:'summary',title:'Observation coverage',capability:'workspace.summary',action:'profile.map'},
].map(Object.freeze));
export const LAYOUTS=Object.freeze([
 {id:'balanced',label:'Balanced',description:'A modular overview with observations and questions side by side.',order:['latest','timeline','experiences','plans','questions','summary'],presentation:'cards'},
 {id:'analytical',label:'Analytical',description:'Time series and detailed counts first, in a compact workspace.',order:['timeline','summary','latest','questions','experiences','plans'],presentation:'analysis'},
 {id:'calm',label:'Calm',description:'One spacious section at a time, with fewer visual elements.',order:['latest','plans','experiences','questions','timeline','summary'],presentation:'stack'},
 {id:'reflective',label:'Reflective',description:'Recent experiences and questions first, in a text-led journal.',order:['experiences','questions','latest','plans','timeline','summary'],presentation:'journal'},
].map(p=>Object.freeze({...p,order:Object.freeze(p.order)})));
const ids=DASHBOARD_WIDGETS.map(w=>w.id);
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
 if(Array.isArray(value.hidden))result.hidden=[...new Set(value.hidden.filter(id=>ids.includes(id)))];
 return result;
}
export function composeDashboard(preferences){
 const p=normalizeDashboardPreferences(preferences);
 return {version:DASHBOARD_VERSION,presentation:LAYOUTS.find(l=>l.id===p.layout).presentation,density:p.density,timelineView:p.timelineView,widgets:p.order.filter(id=>!p.hidden.includes(id)).map(id=>DASHBOARD_WIDGETS.find(w=>w.id===id)),preferences:p};
}
export function moveDashboardWidget(preferences,id,delta){
 const p=normalizeDashboardPreferences(preferences),i=p.order.indexOf(id);
 if(i<0||![-1,1].includes(delta)||i+delta<0||i+delta>=p.order.length)return p;
 [p.order[i],p.order[i+delta]]=[p.order[i+delta],p.order[i]];
 return p;
}
