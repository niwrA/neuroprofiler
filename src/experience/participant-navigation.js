/** Presentation only. These routes organize existing capabilities; they do not
 * determine availability, diagnose, rank abilities or authorize writes. */
export const DISCOVERY_GROUPS=Object.freeze([
 {id:'reflect',name:'Get to know yourself',description:'Describe how everyday situations feel and what matters to you.',items:[
  {id:'inquiry',label:'Functional inquiry',description:'Reflect on how you function in a setting.'},
  {id:'exploration',label:'Personal exploration',description:'Explore preferences, conditions and what you might want to change.'}
 ]},
 {id:'tasks',name:'Try a cognitive activity',description:'Explore performance under a particular task protocol. These are not ability scores.',items:[
  {id:'interactive',label:'Interactive tasks',description:'Try remembering sequences in forward or reverse order.'},
  {id:'response-speed',label:'Response speed',description:'Explore response timing and accuracy.'},
  {id:'pattern-task',label:'Pattern tasks',description:'Explore how you recognize and apply rules.'},
  {id:'learning-task',label:'Learning and memory',description:'Learn associations and optionally return for delayed retrieval.'}
 ]}
]);
export const PROFILE_PAGES=Object.freeze([
 {id:'functional-overview',label:'Understanding'},
 {id:'cognition',label:'Cognitive evidence'},
 {id:'map',label:'Original map'},
 {id:'worlds',label:'Contexts'},
 {id:'compare',label:'Compare profiles'}
]);
const discoveryScreens=['discover',...DISCOVERY_GROUPS.flatMap(g=>g.items.map(i=>i.id))];
export const NAV_ITEMS=Object.freeze([
 {id:'home',label:'Today',screens:['home']},
 {id:'discover',label:'Discover',screens:discoveryScreens},
 {id:'observe',label:'Observe',screens:['observe','rhythms']},
 {id:'functional-overview',label:'My profile',screens:[...PROFILE_PAGES.map(p=>p.id),'functional-model','patterns','assessment','context-setup','context-assessment']},
 {id:'research',label:'Over time',screens:['research','longitudinal','method','about']}
]);
export function discoveryItem(screen){return DISCOVERY_GROUPS.flatMap(g=>g.items).find(i=>i.id===screen)??null}
export function todayInvitation(summary={},programmes=[]){
 if(programmes.some(p=>p.status==='active'&&p.counts?.due>0))return {title:'A measurement is due',description:'If you feel like taking part, review the current occurrence in your programme.',label:'Open measurement programmes',action:'research.longitudinal'};
 if(!(summary.inquiryCount>0))return {title:'Start with your own experience',description:'Explore how you usually function in a situation that matters to you. You can answer only what you want to share.',label:'Explore how I function',action:'profile.assess'};
 if(!((summary.recallCount??0)+(summary.responseCount??0)+(summary.patternCount??0)+(summary.learningCount??0)>0))return {title:'Explore a cognitive activity',description:'Try a short task and see what it records. There is no required result or target.',label:'Discover activities',action:'discover'};
 return {title:'Explore what you have learned',description:'Review your observations and the questions they raise. You decide what to explore next.',label:'Open my profile',action:'understand.model'};
}

/** Entry presentation state, not an evidence or completeness score. */
export function homeStage(summary={},contextReady=false,preferences={},programmes=[]){
 if(preferences.welcomeDismissed===true||summary.generalReported===true||programmes.length||['contextCount','inquiryCount','explorationCount','recallCount','responseCount','patternCount','learningCount','momentCount','experienceCount','focusedCount','planCount','physiologyCount','endocrineCount'].some(k=>summary[k]>0))return 'daily';
 return contextReady?'resume':'welcome';
}
