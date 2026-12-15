import type { Workspace } from '@psape/domain'
import type { Area } from '@psape/ai'

export type Turn={id:string;prompt:string;response?:string;failed?:boolean}
export type Thread={id:string;workspace:Workspace;area:Area;turns:Turn[]}
export const defaultArea=(workspace:Workspace):Area=>workspace==='moev'?'lesson':'exam'
export const titleOf=(thread:Thread)=>thread.turns[0]?.prompt ?? 'New chat'
export const areaLabel={lesson:'Lesson',exam:'Exam',education:'Education'}
export function makeThread(workspace:Workspace,area=defaultArea(workspace)):Thread{
  return {id:crypto.randomUUID(),workspace,area,turns:[]}
}
