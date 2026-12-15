import { demoExam,demoFunnel,demoProgress,demoReasons,EntryError,examRows,examSummary,funnelRows,progressRows,progressSummary,reasonRows,type EducationRow,type Workspace } from '@psape/domain'
import type { MinistryData } from '@psape/ai'

export type Value=number|string|{formula:string;result?:number|string}
export type InputSheet={name:string; rows:Value[][]}
export const columns=(app:Workspace)=>app==='moed'?['week','mode','eligible','participated','graded','scoreTotal']:['group','entered','progressed']
export const headings=(app:Workspace)=>app==='moed'?['Week','Mode','Eligible','Participated','Graded','Total score']:['Group','Entered','Progressed']
export const label=(app:Workspace)=>app==='moed'?'Exam workbook':'Progression workbook'
export const fixture=(app:Workspace)=>(app==='moed'?demoExam:demoProgress).split('\n').slice(1).map(line=>line.split(',').map(s=>s.trim()!==''&&Number.isFinite(Number(s))?Number(s):s))
/** Entry rows a workbook can hold, under the headings. */
export const maxRows=100
const formula=(value:string,result?:number|string)=>({formula:value,result})
export function sheets(app:Workspace,entries:Value[][]):InputSheet[]{
 // The totals cover the whole entry area, so rows added in the sheet are counted too.
 const end=maxRows+1
 const total=(column:string)=>entries.reduce((n,row)=>n+(typeof row[column.charCodeAt(0)-65]==='number'?Number(row[column.charCodeAt(0)-65]):0),0)
 const sum=(column:string)=>formula('SUM(Entries!'+column+'2:'+column+end+')',total(column))
 const rate=(n:number,d:number)=>d===0?'':Math.round(n/d*10)/10
 return [{name:'Entries',rows:[headings(app),...entries]},app==='moed'?{name:'Summary',rows:[
 ['Metric','Value'],['Total eligible',sum('C')],['Total participated',sum('D')],['Total graded',sum('E')],['Total score',sum('F')],
 ['Participation %',formula('IF(B2=0,"",ROUND(B3/B2*100,1))',rate(total('D')*100,total('C')))],
 ['Average score %',formula('IF(B4=0,"",ROUND(B5/B4,1))',rate(total('F'),total('E')))],
 ]}:{name:'Summary',rows:[
 ['Metric','Value'],['Total entered',sum('B')],['Total progressed',sum('C')],
 ['Progressed %',formula('IF(B2=0,"",ROUND(B3/B2*100,1))',rate(total('C')*100,total('B')))],
 ]}]
}
export function validated(app:Workspace,entries:Value[][]){
 if(!entries.length) throw Error('Enter at least one row in Entries.')
 entries.forEach((row,r)=>row.forEach((v,c)=>{if(typeof v==='object')throw new EntryError('Row '+(r+1)+': type a number in '+headings(app)[c]+' instead of a formula. Undo (Ctrl+Z) or type the number over it.',r+1,columns(app)[c])}))
 const rows=entries.map(cells=>Object.fromEntries(columns(app).map((k,i)=>[k,String(cells[i]??'')])))
 return app==='moed'?{kind:'exam' as const,rows:examSummary(examRows(rows))}:{kind:'progress' as const,rows:progressSummary(progressRows(rows))}
}

const sample=(text:string)=>{const [head,...lines]=text.split('\n');const keys=head.split(',');return lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],v.trim()])))}
const safe=<T,>(fn:()=>T)=>{try{return fn()}catch{return undefined}}
/**
 * What the AI tools can read. Exam and progression figures come from the workbook the user edits;
 * reasons, funnel stages and education figures are synthetic samples until those sources are agreed.
 */
export function ministryData(app:Workspace,entries:Value[][],education:EducationRow[]=[]):MinistryData{
 const rows=entries.map(cells=>Object.fromEntries(columns(app).map((k,i)=>[k,String(cells[i]??'')])))
 const source='workbook (synthetic pilot rows)',demo='synthetic sample, not real data'
 return app==='moed'?{
  exam:safe(()=>({rows:examRows(rows),source})),
  education:{rows:education,source:'education page (synthetic pilot rows)'},
 }:{
  progress:safe(()=>({rows:progressRows(rows),source})),
  funnel:{rows:funnelRows(sample(demoFunnel)),source:demo},
  reasons:{rows:reasonRows(sample(demoReasons)),source:demo},
 }
}
