import type { Area } from '@psape/ai'
import type { Workspace } from '@psape/domain'
export type State='draft'|'active'|'archived'
export type RecordKind='Instruction'|'Rubric'|'Example'
export type MemoryRecord={id:string;title:string;body:string;scope:Area;kind:RecordKind;state:State;updated:string;replaces?:string}
export const scopes=(app:Workspace):Area[]=>app==='moev'?['lesson']:['exam','education']
export const storageKey=(app:Workspace)=>'psape-'+app+'-memory-v1'
export const eligible=(records:MemoryRecord[],area:Area)=>records.filter(r=>r.scope===area&&r.state==='active').slice(0,12)
export function loadMemory(app:Workspace):MemoryRecord[]{
 try {
   const data:unknown=JSON.parse(localStorage.getItem(storageKey(app))??'[]')
   return Array.isArray(data)?data.filter((r):r is MemoryRecord=>!!r&&typeof r.id==='string'&&typeof r.title==='string'&&typeof r.body==='string'&&scopes(app).includes(r.scope)&&['draft','active','archived'].includes(r.state)&&['Instruction','Rubric','Example'].includes(r.kind)&&typeof r.updated==='string'):[]
 } catch { return [] }
}

/** Turn chat feedback into a Draft example. It only reaches the AI after a lead approves it in Memory. */
export function feedbackDraft(scope:Area,prompt:string,response:string,correction?:string):MemoryRecord{
 const clip=(t:string,n:number)=>t.length>n?t.slice(0,n-1)+'…':t
 return {id:crypto.randomUUID(),scope,kind:'Example',state:'draft',updated:new Date().toISOString(),
  title:clip((correction?'Correction: ':'Good answer: ')+prompt,100),
  body:clip(correction?`Question: ${prompt}\nBetter answer: ${correction}\nThe assistant had said: ${clip(response,400)}`:`Question: ${prompt}\nGood answer: ${response}`,2000)}
}
export const asGuidance=(records:MemoryRecord[])=>records.map(r=>({id:r.id,title:r.title,body:r.body,kind:r.kind}))
