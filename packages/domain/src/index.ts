export type Workspace = 'moev' | 'moed'
export type Mode = 'in-person' | 'online'
export type ExamRow = {week: string; mode: Mode; eligible: number; participated: number; graded: number; scoreTotal: number}
export type ProgressRow = {group: string; entered: number; progressed: number}
export type Criterion = {id: string; label: string; guidance: string}
export const pilotChecklist: Criterion[] = [
  {id:'objective',label:'Lesson objective',guidance:'What did the response say the lesson set out to do?'},
  {id:'understanding',label:'Evidence of understanding',guidance:'What did the learner say or do that showed understanding?'},
  {id:'next-step',label:'Next step',guidance:'Did the response record an action to follow up?'},
]
export const ratio = (n:number,d:number) => d === 0 ? null : 100*n/d
/** A problem with one entry, in words a person can act on, with the row and column it is in. */
export class EntryError extends Error {
  constructor(message:string, readonly row?:number, readonly field?:string){ super(message) }
}
const fieldLabels:Record<string,string> = {week:'Week',mode:'Mode',eligible:'Eligible',participated:'Participated',graded:'Graded',scoreTotal:'Total score',group:'Group',entered:'Entered',progressed:'Progressed'}
const where = (row:number) => 'Row '+row+': '
const pad = (n:number) => String(n).padStart(2,'0')
/** Read a week typed in a common way (2026-12-01, 2026/12/1, 1 Dec 2026, or a spreadsheet date number) as YYYY-MM-DD. */
export function readDate(raw:string|undefined):string|null {
  const text=raw?.trim()??''
  if(!text) return null
  let m=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text)
  if(m){const [y,mo,d]=[+m[1],+m[2],+m[3]];const t=new Date(Date.UTC(y,mo-1,d));return t.getUTCFullYear()===y&&t.getUTCMonth()===mo-1&&t.getUTCDate()===d?y+'-'+pad(mo)+'-'+pad(d):null}
  if(/^\d{5}$/.test(text)){const t=new Date(Date.UTC(1899,11,30)+Number(text)*864e5);return t.getUTCFullYear()+'-'+pad(t.getUTCMonth()+1)+'-'+pad(t.getUTCDate())}
  if(/[a-z]/i.test(text)&&/\d{4}/.test(text)){const t=new Date(text);if(!Number.isNaN(t.getTime()))return t.getFullYear()+'-'+pad(t.getMonth()+1)+'-'+pad(t.getDate())}
  return null
}
/** Read a participation mode typed in a common way. */
export function readMode(raw:string|undefined):Mode|null {
  const text=(raw??'').trim().toLowerCase().replace(/[\s_]+/g,'-')
  return text==='in-person'||text==='inperson'||text==='person'?'in-person':text==='online'||text==='on-line'?'online':null
}
const amount = (raw:string|undefined,field:string,row=0,whole=true) => {
  const label=fieldLabels[field]??field
  if(!raw?.trim()) throw new EntryError(where(row)+'enter a number for '+label+'.',row,field)
  if(!/^\d+(?:\.\d+)?$/.test(raw.trim())) throw new EntryError(where(row)+label+' needs a number of 0 or more.',row,field)
  const n=Number(raw)
  if(!Number.isFinite(n) || (whole && !Number.isSafeInteger(n))) throw new EntryError(where(row)+label+' needs a whole number.',row,field)
  return n
}
export function examRows(rows:Record<string,string>[]):ExamRow[] {
  const seen=new Set<string>()
  return rows.map((r,i)=>{
    const row=i+1, week=readDate(r.week), mode=readMode(r.mode)
    if(!week) throw new EntryError(where(row)+'write Week as a date, like 2026-12-01.',row,'week')
    if(!mode) throw new EntryError(where(row)+'write Mode as In person or Online.',row,'mode')
    const eligible=amount(r.eligible,'eligible',row), participated=amount(r.participated,'participated',row), graded=amount(r.graded,'graded',row),scoreTotal=amount(r.scoreTotal,'scoreTotal',row,false)
    if(seen.has(week+mode)) throw new EntryError(where(row)+'this week and mode are already in an earlier row. Keep one row for each, a duplicate is not allowed.',row,'mode')
    seen.add(week+mode)
    if(participated>eligible) throw new EntryError(where(row)+'Participated can’t be more than Eligible.',row,'participated')
    if(graded>participated) throw new EntryError(where(row)+'Graded can’t be more than Participated.',row,'graded')
    if(scoreTotal>100*graded) throw new EntryError(where(row)+'Total score is the sum of percentage scores, so it can’t be more than 100 × Graded.',row,'scoreTotal')
    return {week,mode,eligible,participated,graded,scoreTotal}
  })
}
export function progressRows(rows:Record<string,string>[]):ProgressRow[] {
  const seen=new Set<string>()
  return rows.map((r,i)=>{
    const row=i+1, group=r.group?.trim()
    if(!group) throw new EntryError(where(row)+'enter a name for Group.',row,'group')
    if(seen.has(group.toLowerCase())) throw new EntryError(where(row)+'“'+group+'” is already in an earlier row. Give each group its own name.',row,'group')
    const entered=amount(r.entered,'entered',row),progressed=amount(r.progressed,'progressed',row)
    if(progressed>entered) throw new EntryError(where(row)+'Progressed can’t be more than Entered.',row,'progressed')
    seen.add(group.toLowerCase())
    return {group,entered,progressed}
  })
}
export function examSummary(rows: ExamRow[]) {
  const sum=(rs:ExamRow[])=>{const v=rs.reduce((a,r)=>({eligible:a.eligible+r.eligible,participated:a.participated+r.participated,graded:a.graded+r.graded,scoreTotal:a.scoreTotal+r.scoreTotal}),{eligible:0,participated:0,graded:0,scoreTotal:0});return {...v,rate:ratio(v.participated,v.eligible),average:v.graded?v.scoreTotal/v.graded:null}}
  return [...new Set(rows.map(r=>r.week))].sort().slice(-2).map(week=>{
    const rs=rows.filter(r=>r.week===week)
    return {week,total:sum(rs),modes:rs.map(r=>({mode:r.mode,...sum([r])})),partial:!rs.some(r=>r.mode==='in-person')||!rs.some(r=>r.mode==='online')}
  })
}
export function progressSummary(rows:ProgressRow[]) {
  const counts=rows.reduce((a,r)=>({entered:a.entered+r.entered,progressed:a.progressed+r.progressed}),{entered:0,progressed:0})
  return [...rows.map(r=>({...r,rate:ratio(r.progressed,r.entered)})),{group:'All imported groups',...counts,rate:ratio(counts.progressed,counts.entered)}]
}
export const demoExam='week,mode,eligible,participated,graded,scoreTotal\n2026-12-01,in-person,12,9,8,576\n2026-12-01,online,8,5,5,360\n2026-12-08,in-person,12,10,9,702\n2026-12-08,online,8,6,6,444'
export const demoProgress='group,entered,progressed\nGroup A,12,8\nGroup B,9,3'
export * from './analysis'
