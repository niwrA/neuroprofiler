/** Presentation only. These routes organize existing capabilities; they do not
 * determine availability, diagnose, rank abilities or authorize writes. */
export const DISCOVERY_GROUPS=Object.freeze([
 {id:'reflect',name:'Everyday life',description:'Answer questions about your experiences and preferences.',items:[
  {id:'inquiry',label:'Everyday questions',description:'How do you usually feel and act in a particular setting?'},
  {id:'exploration',label:'What matters to me',description:'Explore what you enjoy and what you might want to change.'}
 ]},
 {id:'games',name:'Games',description:'Play a short challenge and explore how different conditions feel.',items:[
  {id:'magnet-workshop',label:'Magnet Workshop',description:'Push steel crates and use magnetic fields to solve nine puzzles.'},
  {id:'memory-garden',label:'Memory Garden',description:'Remember where the shapes were. Choose your own pace.'},
  {id:'fireflies',label:'Fireflies',description:'Catch the circles and leave the diamonds alone.'},
  {id:'shape-location-recall',label:'Shapes & locations',description:'Remember which shape went where, or reconstruct a pixel pattern.'}
 ]},
 {id:'tasks',name:'Thinking activities',description:'Try a short activity. Results describe the task, not your overall ability.',items:[
  {id:'interactive',label:'Remember sequences',description:'Recall numbers in the same or reverse order.'},
  {id:'response-speed',label:'Response speed',description:'Respond to a signal and see your timing and accuracy.'},
  {id:'pattern-task',label:'Recognize patterns',description:'Find a rule and try it with new examples.'},
  {id:'learning-task',label:'Learning and memory',description:'Learn word pairs and return later to see what you remember.'}
 ]}
]);
export const PROFILE_PAGES=Object.freeze([
 {id:'functional-overview',label:'Overview'},
 {id:'cognition',label:'Thinking activities'},
 {id:'map',label:'Questionnaire map'},
 {id:'worlds',label:'Everyday settings'},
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
 if(preferences.welcomeDismissed===true||summary.generalReported===true||programmes.length||['memoryGardenCount','contextCount','inquiryCount','explorationCount','recallCount','responseCount','patternCount','learningCount','momentCount','experienceCount','focusedCount','planCount','physiologyCount','endocrineCount'].some(k=>summary[k]>0))return 'daily';
 return contextReady?'resume':'welcome';
}
