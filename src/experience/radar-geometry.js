import {stats} from '../data.js'
export const radarStats=['focus','switching','detail','bigPicture','starting','planning','sociability','sensitivity'].map(id=>stats.find(s=>s.id===id))
export function polarPoint(index,total,radius){const angle=Math.PI*2*index/total-Math.PI/2;return {x:160+Math.cos(angle)*radius,y:160+Math.sin(angle)*radius}}
export function radarPolygon(values,fraction=null){return radarStats.map((stat,index)=>{const score=fraction===null?values[stat.id]:fraction*100;const point=polarPoint(index,radarStats.length,18+score/100*105);return point.x+','+point.y}).join(' ')}
