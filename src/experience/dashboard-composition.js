/** Presentation preferences are separate from personality/self-report data. */
import {DASHBOARD_VERSION,LAYOUTS,defaultDashboardPreferences,normalizeDashboardPreferences} from '../application/presentation-preferences.js';
export {DASHBOARD_VERSION,LAYOUTS,defaultDashboardPreferences,normalizeDashboardPreferences};
export const DASHBOARD_WIDGETS=Object.freeze([
 {id:'latest',title:'Latest recorded moment',capability:'observation.latest',action:'observe.moment'},
 {id:'timeline',title:'Energy over time',capability:'observation.timeline',action:'observe.moment'},
 {id:'experiences',title:'Recent experiences',capability:'experience.recent',action:'observe.facet'},
 {id:'questions',title:'Possible explanations',capability:'model.questions',action:'understand.model'},
 {id:'plans',title:'My observation plans',capability:'research.plans',action:'research.plans'},
 {id:'summary',title:'Observation coverage',capability:'workspace.summary',action:'understand.model'},
].map(Object.freeze));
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
