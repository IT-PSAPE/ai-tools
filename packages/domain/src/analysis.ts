// Deterministic analysis that the AI layer explains but never computes itself.
import {examSummary,ratio,type ExamRow,type Mode} from './index'

type WeekSummary=ReturnType<typeof examSummary>[number]
const round=(n:number|null)=>n===null?null:Math.round(n*10)/10
const change=(now:number|null,before:number|null)=>now===null||before===null?null:round(now-before)
const fmt=(n:number|null)=>n===null?'n/a':n.toFixed(1)+'%'
const signed=(n:number)=>(n>0?'+':'')+n.toFixed(1)+' pts'
const modeName=(m:Mode)=>m==='in-person'?'In-person':'Online'

export type ExamComparison={
  previous?:WeekSummary;current?:WeekSummary;complete:boolean
  participationChange:number|null;averageChange:number|null
  modes:{mode:Mode;rate:number|null;average:number|null;rateChange:number|null;averageChange:number|null}[]
  observations:string[]
}
/** Compare the latest two reporting weeks: totals, each participation mode and plain-language observations. */
export function examComparison(rows:ExamRow[]):ExamComparison{
  const weeks=examSummary(rows)
  const [previous,current]=weeks.length===2?weeks:[undefined,weeks[0]]
  const observations:string[]=[]
  if(!current)return {complete:false,participationChange:null,averageChange:null,modes:[],observations:['No exam rows have been entered.']}
  const complete=!!previous&&!previous.partial&&!current.partial
  const participationChange=complete?change(current.total.rate,previous!.total.rate):null
  const averageChange=complete?change(current.total.average,previous!.total.average):null
  const modes=(['in-person','online'] as Mode[]).map(mode=>{
    const now=current.modes.find(m=>m.mode===mode),before=previous?.modes.find(m=>m.mode===mode)
    return {mode,rate:round(now?.rate??null),average:round(now?.average??null),
      rateChange:change(now?.rate??null,before?.rate??null),averageChange:change(now?.average??null,before?.average??null)}
  })
  if(!previous)observations.push(`Only one week (${current.week}) is recorded, so there is nothing to compare yet.`)
  for(const w of [previous,current])if(w?.partial)observations.push(`${w.week} is missing a participation mode, so its totals are incomplete.`)
  if(participationChange!==null)observations.push(participationChange===0?`Participation held at ${fmt(current.total.rate)}.`:
    `Participation ${participationChange>0?'rose':'fell'} from ${fmt(previous!.total.rate)} to ${fmt(current.total.rate)} (${signed(participationChange)}).`)
  if(averageChange!==null)observations.push(averageChange===0?`The average score held at ${fmt(current.total.average)}.`:
    `The average score ${averageChange>0?'rose':'fell'} from ${fmt(previous!.total.average)} to ${fmt(current.total.average)} (${signed(averageChange)}).`)
  const [person,online]=modes
  if(person.rate!==null&&online.rate!==null&&Math.abs(person.rate-online.rate)>=5){
    const [lead,lag]=person.rate>online.rate?[person,online]:[online,person]
    observations.push(`${modeName(lag.mode)} participation (${fmt(lag.rate)}) trails ${modeName(lead.mode).toLowerCase()} (${fmt(lead.rate)}) by ${(lead.rate!-lag.rate!).toFixed(1)} pts.`)
  }
  if(person.average!==null&&online.average!==null&&Math.abs(person.average-online.average)>=5){
    const [lead,lag]=person.average>online.average?[person,online]:[online,person]
    observations.push(`${modeName(lead.mode)} learners averaged ${fmt(lead.average)}, ahead of ${modeName(lag.mode).toLowerCase()} learners at ${fmt(lag.average)}.`)
  }
  const moved=modes.filter(m=>m.rateChange!==null&&Math.abs(m.rateChange)>=5)
  for(const m of moved)observations.push(`${modeName(m.mode)} participation moved ${signed(m.rateChange!)} week on week.`)
  return {previous,current,complete,participationChange,averageChange,modes,observations}
}

// Qualitative reasons: why fruit did not progress to the next stage.
export type ReasonRow={group:string;stage:string;reason:string;count:number}
const whole=(raw:string|undefined,label:string)=>{
  const s=raw?.trim()??''
  if(!/^\d+$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error('Missing or invalid '+label+'.')
  return Number(s)
}
export function reasonRows(rows:Record<string,string>[]):ReasonRow[]{
  return rows.map(r=>{
    const group=r.group?.trim(),stage=r.stage?.trim(),reason=r.reason?.trim()
    if(!group||!stage||!reason)throw Error('Each reason row needs a group, stage and reason.')
    return {group,stage,reason,count:whole(r.count,'count')}
  })
}
export type Share={label:string;count:number;share:number|null}
const shares=(rows:ReasonRow[],key:(r:ReasonRow)=>string):Share[]=>{
  const total=rows.reduce((n,r)=>n+r.count,0),map=new Map<string,number>()
  for(const r of rows)map.set(key(r),(map.get(key(r))??0)+r.count)
  return [...map].map(([label,count])=>({label,count,share:round(ratio(count,total))})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label))
}
/** Share of fruit lost to each reason, overall, per stage and the top reason per group. */
export function reasonSummary(rows:ReasonRow[]){
  const total=rows.reduce((n,r)=>n+r.count,0)
  const groups=[...new Set(rows.map(r=>r.group))].sort().map(group=>{
    const own=rows.filter(r=>r.group===group)
    return {group,total:own.reduce((n,r)=>n+r.count,0),top:shares(own,r=>r.reason)[0]?.label??null}
  })
  return {total,byReason:shares(rows,r=>r.reason),byStage:shares(rows,r=>r.stage),groups}
}

// A staged funnel (for example contact → BB → centre). Stage names are placeholders until MoEV confirms them.
export const pilotStages=['Contacted','Started BB','Reached centre']
export type FunnelRow={group:string;counts:number[]}
export function funnelRows(rows:Record<string,string>[],stages=pilotStages):FunnelRow[]{
  const seen=new Set<string>()
  return rows.map(r=>{
    const group=r.group?.trim()
    if(!group||seen.has(group.toLowerCase()))throw Error('Use unique, non-blank group labels.')
    seen.add(group.toLowerCase())
    const counts=stages.map(s=>whole(r[s],s))
    if(counts.some((c,i)=>i>0&&c>counts[i-1]))throw Error(`${group}: a later stage cannot be larger than the stage before it.`)
    return {group,counts}
  })
}
/** Step conversion (stage n ÷ stage n-1) and overall conversion (last ÷ first) for each group and in total. */
export function funnelSummary(rows:FunnelRow[],stages=pilotStages){
  const describe=(group:string,counts:number[])=>({group,counts,
    steps:stages.slice(1).map((stage,i)=>({from:stages[i],to:stage,rate:round(ratio(counts[i+1],counts[i]))})),
    overall:round(ratio(counts.at(-1)??0,counts[0]??0))})
  const totals=stages.map((_,i)=>rows.reduce((n,r)=>n+r.counts[i],0))
  return {stages,groups:rows.map(r=>describe(r.group,r.counts)),total:describe('All groups',totals)}
}

// MOED education: attendance and assignment submission per week and class.
export type EducationRow={week:string;cohort:string;expected:number;attended:number;due:number;submitted:number}
export function educationRows(rows:Record<string,string>[]):EducationRow[]{
  const seen=new Set<string>()
  return rows.map((r,i)=>{
    const row='Row '+(i+1)+': ',week=r.week?.trim()??'',cohort=r.cohort?.trim()??''
    if(!/^\d{4}-\d{2}-\d{2}$/.test(week)||new Date(week).toString()==='Invalid Date')throw Error(row+'write Week as a date, like 2026-12-01.')
    if(!cohort)throw Error(row+'enter a name for Class.')
    if(seen.has(week+cohort.toLowerCase()))throw Error(row+cohort+' already has a row for that week. Keep one row for each class and week.')
    seen.add(week+cohort.toLowerCase())
    const n=(v:string|undefined,label:string)=>{try{return whole(v,label)}catch{throw Error(row+'enter a whole number for '+label+'.')}}
    const expected=n(r.expected,'Expected'),attended=n(r.attended,'Attended'),due=n(r.due,'Assignments due'),submitted=n(r.submitted,'Submitted')
    if(attended>expected)throw Error(row+'Attended can’t be more than Expected.')
    if(submitted>due)throw Error(row+'Submitted can’t be more than Assignments due.')
    return {week,cohort,expected,attended,due,submitted}
  })
}
export function educationSummary(rows:EducationRow[]){
  const weeks=[...new Set(rows.map(r=>r.week))].sort().slice(-2).map(week=>{
    const own=rows.filter(r=>r.week===week)
    const sum=(k:'expected'|'attended'|'due'|'submitted')=>own.reduce((n,r)=>n+r[k],0)
    return {week,attended:ratio(sum('attended'),sum('expected')),submitted:ratio(sum('submitted'),sum('due')),
      cohorts:own.map(r=>({cohort:r.cohort,attendance:round(ratio(r.attended,r.expected)),submission:round(ratio(r.submitted,r.due))}))}
  })
  const [before,now]=weeks.length===2?weeks:[undefined,weeks[0]]
  return {weeks:weeks.map(({attended,submitted,...w})=>({...w,attendance:round(attended),submission:round(submitted)})),
    attendanceChange:change(now?.attended??null,before?.attended??null),submissionChange:change(now?.submitted??null,before?.submitted??null)}
}

// BB lesson rubric: weights sum to 100 so a reviewed score reads as "x out of 100".
export type RubricCriterion={id:string;label:string;guidance:string;weight:number}
export type RubricLevel=0|1|2
export const pilotRubric:RubricCriterion[]=[
  {id:'objective',label:'Lesson objective',guidance:'Does the response state what the lesson set out to do?',weight:30},
  {id:'understanding',label:'Evidence of understanding',guidance:'Did the learner say or do something that shows understanding?',weight:40},
  {id:'next-step',label:'Next step',guidance:'Does the response record a concrete follow-up action?',weight:30},
]
/** Weighted score out of 100; null until every criterion has a level. */
export function rubricScore(rubric:RubricCriterion[],levels:Record<string,RubricLevel|undefined>){
  if(rubric.some(c=>levels[c.id]===undefined))return null
  const weight=rubric.reduce((n,c)=>n+c.weight,0)
  if(!weight)return null
  const earned=rubric.reduce((n,c)=>n+c.weight*levels[c.id]!/2,0)
  return Math.round(earned/weight*1000)/10
}

export const demoReasons='group,stage,reason,count\nGroup A,Started BB,Work schedule clash,3\nGroup A,Reached centre,Lost contact,1\nGroup B,Started BB,Lost contact,4\nGroup B,Started BB,Family objection,1\nGroup B,Reached centre,Moved away,1'
export const demoFunnel='group,Contacted,Started BB,Reached centre\nGroup A,12,8,5\nGroup B,9,3,1'
export const demoEducation='week,cohort,expected,attended,due,submitted\n2026-12-01,Class 1,20,16,20,14\n2026-12-01,Class 2,18,12,18,9\n2026-12-08,Class 1,20,18,20,17\n2026-12-08,Class 2,18,13,18,10'
