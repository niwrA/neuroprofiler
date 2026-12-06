export const CONDITION_FIELDS=Object.freeze([{id:'sensoryLoad',label:'Sensory load'},{id:'socialDemand',label:'Social demand'},{id:'timePressure',label:'Time pressure'},{id:'fatigue',label:'Current fatigue'},{id:'stress',label:'Current stress'},{id:'energy',label:'Current energy'}])
export const emptyConditions=()=>Object.fromEntries(CONDITION_FIELDS.map(f=>[f.id,'unknown']))
