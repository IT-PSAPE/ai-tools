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
const amount = (raw:string|undefined,label:string,whole=true) => {
  if(!raw?.trim() || !/^\d+(?:\.\d+)?$/.test(raw.trim())) throw Error('Missing or invalid '+label+'.')
  const n=Number(raw)
  if(!Number.isFinite(n) || (whole && !Number.isSafeInteger(n))) throw Error('Invalid '+label+'.')
  return n
}
export function examRows(rows:Record<string,string>[]):ExamRow[] {
  const seen=new Set<string>()
  return rows.map(r=>{
    const {week,mode}=r
    if(!/^\d{4}-\d{2}-\d{2}$/.test(week??'') || !Number.isFinite(Date.parse(week)) || new Date(week).toISOString().slice(0,10)!==week || (mode!=='in-person'&&mode!=='online')) throw Error('Use a valid week date and an in-person or online mode.')
    const eligible=amount(r.eligible,'eligible'), participated=amount(r.participated,'participated'), graded=amount(r.graded,'graded'),scoreTotal=amount(r.scoreTotal,'scoreTotal',false)
    if(seen.has(week+mode)) throw Error('Duplicate week and mode. Provide one aggregate row per mode.')
    seen.add(week+mode)
    if(graded>participated || participated>eligible || scoreTotal>100*graded) throw Error('Expected graded ≤ participated ≤ eligible and scores on a 0–100 scale.')
    return {week,mode,eligible,participated,graded,scoreTotal}
  })
}
export function progressRows(rows:Record<string,string>[]):ProgressRow[] {
  const seen=new Set<string>()
  return rows.map(r=>{
    const group=r.group?.trim(),entered=amount(r.entered,'entered'),progressed=amount(r.progressed,'progressed')
    if(!group || seen.has(group.toLowerCase()) || progressed>entered) throw Error('Use unique group labels and progression counts no higher than entries.')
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
