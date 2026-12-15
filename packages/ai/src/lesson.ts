import {pilotRubric,rubricScore,type RubricCriterion,type RubricLevel} from '@psape/domain'
import {completeJson} from './harness'
import {clip} from './tokens'
import type {GuidanceItem} from './context'
import type {ModelProvider,Usage} from './types'

export type CriterionReview={id:string;level:RubricLevel;evidence:string;reason:string;evidenceFound:boolean}
export type LessonScore={criteria:CriterionReview[];score:number|null;usage?:Usage;needsReview:true}

const normal=(s:string)=>s.toLowerCase().replace(/[“”"']/g,'').replace(/\s+/g,' ').trim()
/**
 * Score a BB lesson response against the rubric. The model only chooses a level for each criterion
 * and quotes the response; the code checks each quote really appears in the response, drops the
 * level when it doesn't, and does the weighted arithmetic. A reviewer always confirms the result.
 */
export async function scoreLesson({provider,lesson,rubric=pilotRubric,guidance=[],signal}:{provider:ModelProvider;lesson:string;rubric?:RubricCriterion[];guidance?:GuidanceItem[];signal?:AbortSignal}):Promise<LessonScore>{
  const examples=guidance.filter(g=>g.kind!=='Instruction').slice(0,3).map(g=>`${g.kind} "${g.title}": ${clip(g.body,250)}`).join('\n')
  const instructions=guidance.filter(g=>g.kind==='Instruction').slice(0,4).map(g=>'- '+clip(g.body,150)).join('\n')
  const system=['You score a BB lesson response against a checklist. For each criterion pick a level: 0 = not shown, 1 = partly shown, 2 = clearly shown.',
    'Quote the exact words from the response that support the level (copy them character for character, under 25 words). Use an empty quote and level 0 if nothing supports it.',
    'Give a one-sentence reason. Reply with JSON only: {"criteria":[{"id":"...","level":0,"evidence":"...","reason":"..."}]}',
    instructions&&'Ministry instructions:\n'+instructions,examples&&'Approved examples and rubric notes:\n'+examples].filter(Boolean).join('\n\n')
  const user='Checklist:\n'+rubric.map(c=>`${c.id}: ${c.label}. ${c.guidance}`).join('\n')+'\n\nLesson response:\n"""\n'+clip(lesson,1500)+'\n"""'
  const {value,usage}=await completeJson(provider,[{role:'system',content:system},{role:'user',content:user}],raw=>{
    const list=(raw as {criteria?:unknown}).criteria
    if(!Array.isArray(list))throw Error('Missing "criteria" list.')
    return rubric.map(c=>{
      const r=list.find(x=>x&&typeof x==='object'&&(x as {id?:unknown}).id===c.id) as {level?:unknown;evidence?:unknown;reason?:unknown}|undefined
      const level=r&&[0,1,2].includes(Number(r.level))?Number(r.level) as RubricLevel:0
      const evidence=typeof r?.evidence==='string'?r.evidence.trim():''
      const evidenceFound=!!evidence&&normal(lesson).includes(normal(evidence))
      return {id:c.id,level:evidenceFound||level===0?level:0,evidence:evidenceFound?evidence:'',reason:typeof r?.reason==='string'?clip(r.reason,60):'',evidenceFound}
    })
  },{signal})
  return {criteria:value,score:rubricScore(rubric,Object.fromEntries(value.map(c=>[c.id,c.level]))),usage,needsReview:true}
}

const cues:Record<string,string[]>={
  objective:['objective','aim','goal','purpose','learn','learning','lesson is','set out','today we','focus'],
  understanding:['explained','explain','discussed','discuss','answered','shared','described','showed','said','understood','realised','realized','own words','asked','example'],
  'next-step':['next','will','follow up','follow-up','homework','plan','this week','apply','practise','practice','commit','before the next'],
}
/**
 * Offline suggestions for the review, so the flow works without a model. For each criterion it
 * picks the sentence with the most cue words: two or more cues suggest "clearly shown", one cue
 * "partly shown". Quotes are always exact sentences from the response; a reviewer confirms each level.
 */
export function suggestLessonOffline(lesson:string,rubric:RubricCriterion[]=pilotRubric):LessonScore{
  const sentences=lesson.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean)
  const criteria=rubric.map(c=>{
    const words=cues[c.id]??c.label.toLowerCase().split(/\s+/)
    const scored=sentences.map(s=>({s,hits:words.filter(w=>s.toLowerCase().includes(w))})).sort((a,b)=>b.hits.length-a.hits.length)[0]
    const hits=scored?.hits.length??0
    const level=(hits>=2?2:hits===1?1:0) as RubricLevel
    return {id:c.id,level,evidence:level?scored.s:'',evidenceFound:level>0,
      reason:level?'Matched “'+scored.hits.slice(0,3).join('”, “')+'”.':'No sentence mentions this.'}
  })
  return {criteria,score:rubricScore(rubric,Object.fromEntries(criteria.map(c=>[c.id,c.level]))),needsReview:true}
}
