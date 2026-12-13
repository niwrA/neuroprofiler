/** Presentation-only groupings; no eligibility, scoring, or persistence rules. */
export const PROFILE_SECTIONS=Object.freeze([{id:'topics',label:'Explore topics'},{id:'evidence',label:'My observations'},{id:'questions',label:'Questions to explore'}]);
export const MEASUREMENT_SECTIONS=Object.freeze([{id:'schedule',label:'My schedule'},{id:'plan',label:'Set up a plan'},{id:'results',label:'My results'},{id:'details',label:'Measurement details'}]);
export const BIOLOGY_SECTIONS=Object.freeze([{id:'record',label:'Check in'},{id:'history',label:'My history'},{id:'learn',label:'Learn more'}]);
export function measurementEntry(hasProgrammes,hasGuidedReturn=false){return hasGuidedReturn||hasProgrammes?'schedule':'plan'}
