import { stats, contexts, contextQuestionStats, defaults, contextOffsets, groups } from '../data.js';
import { getScoreEvidence } from './measurement.js';
// Historical exploratory heuristics, moved without reinterpreting their meaning.
// No new validity or diagnostic claims.
export function legacyProfileProjection({scores={...defaults},contextScores={},contextWeights={},contextIntake={},observations=[]},compareContext='work'){
function clamp(value) { return Math.max(0, Math.min(100, Math.round(value))) }
function contextualScore(id, contextId) {
  if (contextId === 'self') return scores[id]
  if (contextScores[contextId]?.[id] !== undefined) return contextScores[contextId][id]
  // Illustrative fallback retained for visual compatibility; not a measurement.
  return clamp(scores[id] + (contextOffsets[contextId]?.[id] || 0))
}
function scoreEvidence(id, contextId = 'self') {
  const evidence = getScoreEvidence({ constructId: id, contextId, observations: observations, defaults, contextOffsets })
  const displayed = contextualScore(id, contextId)
  const stored = contextId === 'self' || contextScores[contextId]?.[id] !== undefined
  if (stored && evidence.measured && evidence.value === displayed) return evidence
  return { value: displayed, origin: 'illustrative', measured: false }
}
const hasGeneralEvidence = (() => stats.every(stat => scoreEvidence(stat.id).measured))()

const availableContexts = (() => contexts.filter(context => {
  if (context.id === 'self' || context.id === 'friends' || context.id === 'home' || context.id === 'holiday') return true
  if (context.id === 'work') return contextIntake.workType !== 'none'
  if (context.id === 'learning') return contextIntake.learningType !== 'none'
  if (context.id === 'partner') return contextIntake.relationship !== 'none'
  return true
}))()

function isContextComplete(contextId) { return contextQuestionStats.every(statId => scoreEvidence(statId, contextId).measured) }
const unfinishedContexts = (() => availableContexts.filter(context => context.id !== 'self' && !isContextComplete(context.id)))()
const nextContext = (() => unfinishedContexts[0] || null)()
const completedContextCount = (() => availableContexts.filter(context => context.id !== 'self' && isContextComplete(context.id)).length)()
const measuredContexts = (() => availableContexts.filter(context => context.id !== 'self' && isContextComplete(context.id)))()
const contextProgress = (() => {
  const total = availableContexts.filter(context => context.id !== 'self').length
  return { completed: completedContextCount, total, percentage: total ? Math.round(completedContextCount / total * 100) : 0 }
})()

function acrossContextScore(statId) {
  const measured = measuredContexts.filter(context => contextScores[context.id]?.[statId] !== undefined)
  if (!measured.length) return null
  const totalWeight = measured.reduce((sum, context) => sum + Number(contextWeights[context.id] || 1), 0)
  return Math.round(measured.reduce((sum, context) => sum + contextScores[context.id][statId] * Number(contextWeights[context.id] || 1), 0) / totalWeight)
}

const baselineStats = (() => stats.map(stat => ({ stat, value: acrossContextScore(stat.id) })).filter(item => item.value !== null))()
const baselineMeanGap = (() => baselineStats.length ? Math.round(baselineStats.reduce((sum,item) => sum + Math.abs(item.value - scores[item.stat.id]), 0) / baselineStats.length) : null)()
const widestContextRange = (() => {
  if (measuredContexts.length < 2) return null
  return stats.map(stat => {
    const values = measuredContexts.map(context => contextScores[context.id]?.[stat.id]).filter(value => value !== undefined)
    return { stat, range: values.length > 1 ? Math.max(...values) - Math.min(...values) : 0 }
  }).sort((a,b) => b.range - a.range)[0]
})()

const contextDifferences = (() => stats.map(stat => ({
  stat, base: scores[stat.id], context: contextualScore(stat.id, compareContext),
  delta: contextualScore(stat.id, compareContext) - scores[stat.id],
})).sort((a,b) => Math.abs(b.delta) - Math.abs(a.delta)))()
const obviousDifferences = (() => contextDifferences.filter(item => Math.abs(item.delta) >= 14).slice(0, 5))()
const clearSimilarities = (() => contextDifferences.filter(item => Math.abs(item.delta) <= 5).slice(0, 5))()
const contextMeasured = (() => isContextComplete(compareContext))()
const contextSpread = (() => Math.max(0, ...stats.map(stat => {
  const values = availableContexts.filter(c => c.id !== 'self' && isContextComplete(c.id) && scoreEvidence(stat.id, c.id).measured).map(c => contextualScore(stat.id, c.id))
  if (scoreEvidence(stat.id).measured) values.push(scores[stat.id])
  return values.length > 1 ? Math.max(...values) - Math.min(...values) : 0
})))()

const followUpIndicators = (() => [
  { id:'sensory', title:'Sensory sensitivity & load', signal:'Sensitivity, filtering and recovery', active:scores.sensitivity>=70 || scores.filtering<=35, detail:'Explore which sensory channels, environments and recovery strategies matter. This is broader than any single diagnosis.' },
  { id:'attention-depth', title:'Deep-focus attention style', signal:'Focus, switching and interruption recovery', active:scores.focus>=75 && scores.switching<=45, detail:'Explore hyperfocus, task re-entry, interest effects and the cost of interruption.' },
  { id:'attention-shift', title:'Variable or novelty-led attention', signal:'Switching, starting, finishing and variety', active:scores.variety>=70 || (scores.starting<=40 && scores.finishing<=45), detail:'Explore activation, time structure, novelty and attention regulation; a follow-up could screen relevant ADHD-like patterns without diagnosing.' },
  { id:'cognitive', title:'Advanced learning / cognitive complexity', signal:'Curiosity, systems thinking, detail and memory', active:[scores.curiosity,scores.bigPicture,scores.detail,scores.memory].filter(v=>v>=75).length>=3, detail:'Explore learning speed, abstraction, intensity and educational fit. Self-report cannot establish giftedness or intelligence; that requires appropriate standardised assessment.' },
  { id:'social-context', title:'Social expression across contexts', signal:'Sociability, expression and directness vary by setting', active:contextSpread>=22, detail:'Explore familiarity, role demands, masking or adaptation, felt safety and recovery cost rather than assuming one “true” social self.' },
  { id:'predictability', title:'Predictability & change', signal:'Change comfort, structure and planning', active:scores.change<=40 || scores.structure>=78, detail:'Explore preparation time, uncertainty, routines and the difference between capable adaptation and low-cost adaptation.' },
  { id:'autistic-patterns', title:'Autistic-style sensory/social patterns', signal:'A combination, never one score', active:scores.sensitivity>=75 && scores.filtering<=45 && (scores.change<=45 || scores.directness>=75), detail:'A future follow-up could explore lifelong sensory, communication, routine and interest patterns. This map alone cannot indicate autism.' },
  { id:'energy', title:'Recovery & sustainable demand', signal:'Recovery speed plus context shifts', active:scores.recovery<=40, detail:'Explore whether cognitive, social or sensory effort predicts delayed fatigue, and which forms of rest actually restore usable capacity.' },
])()

function resultScore(statId) { return acrossContextScore(statId) ?? (scoreEvidence(statId).measured ? scores[statId] : null) }
function measuredContextValues(statId) { return measuredContexts.map(context => ({ context, value: contextScores[context.id]?.[statId] })).filter(item => item.value !== undefined) }
function evidenceFor(statIds) {
  const valuesByStat = statIds.map(statId => measuredContextValues(statId).map(item => item.value))
  const maxSpread = Math.max(0, ...valuesByStat.map(values => values.length > 1 ? Math.max(...values) - Math.min(...values) : 0))
  const contextCount = measuredContexts.length
  if (!valuesByStat.some(values => values.length)) return { label: 'Exploratory general self-report', confidence: 'early' }
  return maxSpread >= 20 ? { label: 'Reported context difference', confidence: 'context' } : contextCount >= 2 ? { label: 'Reports across ' + contextCount + ' contexts (not validated)', confidence: 'early' } : { label: 'One context reported', confidence: 'early' }
}
function contextExtremes(statId) {
  const values = measuredContextValues(statId).sort((a,b) => b.value - a.value)
  if (values.length < 2) return null
  return { high: values[0], low: values[values.length - 1], gap: values[0].value - values[values.length - 1].value }
}
const interpretationPatterns = (() => {
  const score = resultScore
  const patterns = [
    { id:'deep-work', title:'Deep work engine', icon:'◉', active:score('focus')>=68, stats:['focus','switching'], strength:'You may sustain attention long enough to build, investigate or refine work that rewards continuity.', challenge:score('switching')<=48 ? 'Interruptions may erase momentum and require reconstruction time that others cannot see.' : 'Long focus may still narrow awareness of time, messages or physical needs.', supports:['Protected focus blocks','A visible place to park the current thread','Batching questions and messages'], watch:'Notice whether depth remains useful or turns into difficulty disengaging.' },
    { id:'systems', title:'Systems and fine grain', icon:'⌘', active:score('bigPicture')>=68 && score('detail')>=68, stats:['bigPicture','detail'], strength:'You may connect an overall model with small inconsistencies—useful for architecture, diagnosis, design and quality work.', challenge:'Seeing both system and detail can expand the problem, increase checking or make “good enough” closure harder.', supports:['Define the decision before exploring','Separate discovery from delivery','Agree what level of precision matters'], watch:'Check whether additional detail is still changing the decision.' },
    { id:'discovery', title:'Discovery drive', icon:'✦', active:score('curiosity')>=72, stats:['curiosity','finishing','starting'], strength:'Questions, novelty and unexplained patterns may generate energy and unusually broad learning.', challenge:score('finishing')<=52 || score('starting')<=45 ? 'Interesting side paths may compete with starting or closing necessary work.' : 'High curiosity can still create too many simultaneous commitments.', supports:['Keep a question parking lot','Give exploration a time boundary','Pair novelty with a clear finish condition'], watch:'Distinguish useful exploration from avoidance of the current task.' },
    { id:'careful-launch', title:'Careful launch', icon:'↗', active:score('planning')-score('starting')>=18, stats:['planning','starting'], strength:'Once moving, you may bring foresight, sequencing and awareness of dependencies that prevent avoidable mistakes.', challenge:'The first concrete action may need more activation than the later planning and execution suggest.', supports:['Define a two-minute first action','Use an external start cue','Let a rough prototype precede the complete plan'], watch:'A slow start is not the same as low motivation or low capability.' },
    { id:'sensitivity', title:'High-resolution sensing', icon:'≈', active:score('sensitivity')>=68, stats:['sensitivity','filtering','recovery'], strength:'Subtle sensory, emotional or interpersonal changes may become available earlier and in greater detail.', challenge:score('filtering')<=50 ? 'Busy environments may keep too many signals foregrounded, increasing effort and delayed fatigue.' : 'Even with good filtering, sustained intensity may accumulate before it becomes obvious.', supports:['Control one sensory channel','Choose lower-density environments for complex work','Schedule recovery before capacity is exhausted'], watch:'Sensitivity can increase responsiveness to supportive as well as difficult environments.' },
    { id:'people-model', title:'Perspective builder', icon:'◇', active:score('perspective')>=70, stats:['perspective','expressing','directness'], strength:'You may construct several plausible viewpoints and anticipate how information will land with different people.', challenge:'Modelling many perspectives can delay your own position, create over-responsibility or make a direct boundary harder.', supports:['State your own need before modelling others','Ask rather than infer when possible','Separate understanding from agreement'], watch:'Perspective taking is useful evidence, not mind-reading.' },
    { id:'autonomy', title:'Autonomy and meaning', icon:'△', active:score('independence')>=70 || score('purpose')>=75, stats:['independence','purpose','structure'], strength:'Ownership and a credible reason may unlock persistence, invention and unusually high commitment.', challenge:'Close control, arbitrary process or work disconnected from values may create friction disproportionate to task difficulty.', supports:['Agree outcomes, constraints and decision rights','Connect routine work to a concrete beneficiary','Ask which rules are fixed and which are negotiable'], watch:'Low engagement can reflect fit, but may also reflect fatigue, health or unclear expectations.' },
    { id:'steady', title:'Endurance with a recovery bill', icon:'∞', active:score('persistence')>=72, stats:['persistence','recovery'], strength:'You may continue through difficult middles after novelty and immediate reward have disappeared.', challenge:score('recovery')<=48 ? 'Visible persistence may conceal a delayed recovery cost and make overextension look sustainable.' : 'Persistence can still keep an outdated goal alive longer than needed.', supports:['Define stopping rules in advance','Track capacity after effort, not only during it','Review whether the goal still deserves persistence'], watch:'Capability during demand does not measure the cost paid afterward.' },
    { id:'predictability', title:'Prepared adaptability', icon:'□', active:score('structure')>=68 || score('change')<=45, stats:['structure','change','planning'], strength:'Clear expectations and advance preparation may free attention for high-quality execution.', challenge:'Late ambiguity or unexpected changes may require rebuilding a mental model before performance returns.', supports:['Make ownership and success criteria explicit','Signal likely changes early','Provide a revised sequence, not only a new destination'], watch:'Needing a transition is different from being unable to adapt.' },
    { id:'social-range', title:'Contextual social range', icon:'◌', active:(contextExtremes('sociability')?.gap||0)>=18 || (contextExtremes('expressing')?.gap||0)>=18, stats:['sociability','expressing','directness'], strength:'Different relationships may unlock substantially different levels of connection, expression and directness.', challenge:'Others may see only one version of you, while adaptation or recovery costs remain private.', supports:['Name the formats in which expression is easiest','Allow preparation or written follow-up','Do not use one social setting as proof of universal capacity'], watch:'Variation may reflect trust, role, group size, sensory load or learned adaptation.' },
  ]
  return patterns.filter(pattern => pattern.active && pattern.stats.every(id => resultScore(id) !== null)).map(pattern => ({ ...pattern, evidence:evidenceFor(pattern.stats), extremes:pattern.stats.map(id => ({ id, data:contextExtremes(id) })).find(item => item.data?.gap >= 12) }))
})()

return {contextualScore,scoreEvidence,hasGeneralEvidence,availableContexts,isContextComplete,unfinishedContexts,nextContext,completedContextCount,measuredContexts,contextProgress,acrossContextScore,baselineStats,baselineMeanGap,widestContextRange,contextDifferences,obviousDifferences,clearSimilarities,contextMeasured,contextSpread,followUpIndicators,resultScore,measuredContextValues,evidenceFor,contextExtremes,interpretationPatterns};
}
export function legacyGroupScore(profile,groupId){
 const members=stats.filter(stat=>stat.group===groupId);
 return Math.round(members.reduce((sum,stat)=>sum+(profile.scores?.[stat.id]??50),0)/members.length);
}

export function legacyReadModel(profile,compareContext='work',visualContext='self'){
 const p=legacyProfileProjection(profile,compareContext);
 const names=['hasGeneralEvidence','availableContexts','unfinishedContexts','nextContext','completedContextCount','measuredContexts','contextProgress','baselineStats','baselineMeanGap','widestContextRange','contextDifferences','obviousDifferences','clearSimilarities','contextMeasured','contextSpread','followUpIndicators','interpretationPatterns'];
 const data=Object.fromEntries(names.map(k=>[k,p[k]]));
 const scores=profile.scores||defaults;
 return {...data,
  measuredDifferences:data.contextDifferences.filter(item=>p.scoreEvidence(item.stat.id,'self').measured&&p.scoreEvidence(item.stat.id,compareContext).measured).map(item=>({...item,meaning:differenceMeaning(item)})),
  contextDifferences:data.contextDifferences.map(item=>({...item,meaning:differenceMeaning(item)})),
  obviousDifferences:data.obviousDifferences.map(item=>({...item,meaning:differenceMeaning(item)})),
  clearSimilarities:data.clearSimilarities.map(item=>({...item,meaning:differenceMeaning(item)})),
  values:Object.fromEntries(contexts.map(c=>[c.id,Object.fromEntries(stats.map(s=>[s.id,p.contextualScore(s.id,c.id)]))])),
  evidence:Object.fromEntries(contexts.map(c=>[c.id,Object.fromEntries(stats.map(s=>[s.id,p.scoreEvidence(s.id,c.id)]))])),
  completeContexts:Object.fromEntries(contexts.map(c=>[c.id,p.isContextComplete(c.id)])),
  baselines:Object.fromEntries(stats.map(s=>[s.id,p.acrossContextScore(s.id)])),
  resultScores:Object.fromEntries(stats.map(s=>[s.id,p.resultScore(s.id)])),
  standoutStats:[...stats].sort((a,b)=>scores[b.id]-scores[a.id]).slice(0,4),
  reloadCost:Math.max(0,Math.min(100,Math.round((100-scores.switching)*.55+(100-scores.filtering)*.45))),
  groupScores:groups.map(g=>({...g,value:Math.round(stats.filter(s=>s.group===g.id).reduce((sum,s)=>sum+p.contextualScore(s.id,visualContext),0)/stats.filter(s=>s.group===g.id).length)})),
 };
}

export function differenceMeaning(item) {
  const direction = item.delta > 0 ? 'more available' : 'less available'
  const meanings = {
    focus:'attention may be supported by interest, clarity, interruption level or role demands',
    switching:'task boundaries and interruptions may create a different reload cost',
    starting:'urgency, accountability, clarity or personal interest may change activation',
    planning:'the setting may invite advance mapping or make improvisation more useful',
    sociability:'familiarity, role expectations and group format may change social energy',
    expressing:'felt safety, time to formulate and communication norms may affect expression',
    directness:'the relationship or role may change how safe explicit communication feels',
    sensitivity:'environmental intensity or available control may change how much input stays foregrounded',
    change:'predictability, ownership and preparation time may affect adaptation',
    recovery:'the mix of cognitive, social and sensory demand may alter recovery time',
  }
  return `${item.stat.label} is ${direction} here (${item.delta > 0 ? '+' : ''}${item.delta}). This suggests ${meanings[item.stat.id] || 'the context changes how this tendency is expressed'}. It does not establish why.`
}

