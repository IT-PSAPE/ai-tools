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
  objective:['objective','objectives','aim','aims','goal','goals','purpose','learn','learning','lesson is about','set out','today','focus','focused','by the end'],
  understanding:['explained','explain','explains','discussed','discuss','answered','shared','described','showed','understood','realised','realized','own words','asked','example','examples','compared','connected'],
  'next-step':['next','follow up','follow-up','homework','this week','apply','practise','practice','commit','committed','before the next','tomorrow','plan to','meet again','next lesson','monday','tuesday','wednesday','thursday','friday','saturday','sunday'],
}
const negator=/^(not|no|nobody|nothing|never|none|without|didn['’]?t|don['’]?t|won['’]?t|wasn['’]?t|weren['’]?t|couldn['’]?t|can['’]?t|cannot|hasn['’]?t|haven['’]?t)$/i
const esc=(w:string)=>w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
/** Cue words found in a sentence as whole words or phrases. A cue next to a negative ("did not explain", "will not") doesn't count. */
function hits(sentence:string,words:string[]){
  return words.filter(w=>{
    const m=new RegExp('\\b'+esc(w)+'\\b','i').exec(sentence)
    if(!m)return false
    const before=sentence.slice(0,m.index).trim().split(/\s+/).slice(-2),after=sentence.slice(m.index+m[0].length).trim().split(/\s+/).slice(0,1)
    return ![...before,...after].some(t=>negator.test(t.replace(/[^\w'’]/g,'')))
  })
}
const reasons:Record<string,[string,string,string]>={
  objective:['The response doesn’t say what the lesson set out to do.','The response hints at the lesson’s aim but doesn’t state it plainly.','The response states what the lesson set out to do.'],
  understanding:['Nothing shows what learners said or did to show understanding.','There’s some sign of understanding, but not what a learner said or did.','The response records what learners said or did that shows understanding.'],
  'next-step':['No follow-up action is recorded.','A follow-up is mentioned, but it isn’t concrete.','A concrete follow-up action is recorded.'],
}
const reasonFor=(c:RubricCriterion,level:RubricLevel)=>reasons[c.id]?.[level]??(level===2?'Clearly shown in the response.':level===1?'Partly shown in the response.':'Not shown in the response.')
/**
 * Offline suggestions for the review, so the flow works without a model. Cue words must match
 * whole words, a negated sentence never counts, and each sentence backs one criterion at most
 * (the one it matches best). Two or more cues suggest "clearly shown", one "partly shown".
 * Quotes are always exact sentences from the response; a reviewer confirms each level.
 */
export function suggestLessonOffline(lesson:string,rubric:RubricCriterion[]=pilotRubric):LessonScore{
  const sentences=lesson.split(/(?<=[.!?])\s+|\n+/).map(s=>s.trim()).filter(Boolean)
  const options=rubric.flatMap((c,ci)=>sentences.map((s,si)=>({ci,si,n:hits(s,cues[c.id]??c.label.toLowerCase().split(/\s+/)).length}))).filter(o=>o.n>0).sort((a,b)=>b.n-a.n||a.si-b.si)
  const pick=new Map<number,{si:number;n:number}>(),used=new Set<number>()
  for(const o of options){if(pick.has(o.ci)||used.has(o.si))continue;pick.set(o.ci,o);used.add(o.si)}
  const criteria=rubric.map((c,ci)=>{
    const p=pick.get(ci),level=(p?(p.n>=2?2:1):0) as RubricLevel
    return {id:c.id,level,evidence:p?sentences[p.si]:'',evidenceFound:!!p,reason:reasonFor(c,level)}
  })
  return {criteria,score:rubricScore(rubric,Object.fromEntries(criteria.map(c=>[c.id,c.level]))),needsReview:true}
}

const strengths:Record<string,string>={objective:'you set out clearly what the lesson was for',understanding:'you recorded what learners actually said and did',
  'next-step':'you closed with a concrete next step'}
const gaps:Record<string,string>={objective:'say in one sentence what the lesson set out to do',understanding:'write down one thing a learner said or did that shows they understood',
  'next-step':'end with one concrete action learners will take before the next lesson'}
/**
 * A short note to the teacher from the reviewed levels: one strength, one gap with its quote,
 * and one next step. Written from the levels the reviewer confirmed, so it never claims more.
 */
export function teacherNote(criteria:{id:string;level:RubricLevel|null|undefined;evidence?:string}[],rubric:RubricCriterion[]=pilotRubric):string{
  const known=criteria.filter(c=>c.level!=null) as {id:string;level:RubricLevel;evidence?:string}[]
  if(known.length<rubric.length)return ''
  const label=(id:string)=>rubric.find(c=>c.id===id)?.label.toLowerCase()??id
  const best=known.find(c=>c.level===2)
  const todo=known.filter(c=>c.level<2).sort((a,b)=>a.level-b.level)
  const gap=(c:{id:string})=>gaps[c.id]??'show the '+label(c.id)+' more clearly'
  const parts=[best?`Thank you for this. It works well because ${strengths[best.id]??'the '+label(best.id)+' comes through clearly'}${best.evidence?`: “${clip(best.evidence,140).replace(/[.!?]$/,'')}”`:''}.`
    :known.some(c=>c.level>0)?'Thank you for this. There is a start here to build on.':'Thank you for sending this. The response doesn’t yet show the three things the checklist looks for.']
  if(!todo.length)parts.push('Every part of the checklist is clearly shown, so keep this shape for your next lesson.')
  else{
    const [first,...rest]=todo
    parts.push(`To make it stronger, ${gap(first)}.`+(first.level===1&&first.evidence?` You wrote “${clip(first.evidence,120).replace(/[.!?]$/,'')}”, which goes part of the way.`:''))
    if(rest.length)parts.push(`After that, ${rest.map(gap).join(', and ')}.`)
  }
  return parts.join(' ')
}
