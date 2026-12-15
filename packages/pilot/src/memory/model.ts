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
