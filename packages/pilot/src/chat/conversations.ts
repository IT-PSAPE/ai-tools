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

const key=(workspace:Workspace)=>'psape:chats:v1:'+workspace
export function loadChats(workspace:Workspace):Thread[]{
  try{
    const saved:unknown=JSON.parse(localStorage.getItem(key(workspace))??'[]')
    if(!Array.isArray(saved))return []
    return saved.slice(0,40).flatMap(row=>{
      if(!row||row.workspace!==workspace||typeof row.id!=='string'||!Array.isArray(row.turns)||
        (workspace==='moev'?row.area!=='lesson':!['exam','education'].includes(row.area)))return []
      const turns:Turn[]=row.turns.slice(-80).filter((turn:Turn)=>turn&&typeof turn.id==='string'&&typeof turn.prompt==='string')
        .map((turn:Turn)=>({id:turn.id,prompt:turn.prompt,response:typeof turn.response==='string'?turn.response:undefined,failed:!turn.response}))
      return turns.length?[{id:row.id,workspace,area:row.area,turns}]:[]
    })
  }catch{return []}
}
export function saveChats(workspace:Workspace,threads:Thread[]):boolean{
  try{
    localStorage.setItem(key(workspace),JSON.stringify(threads.filter(t=>t.turns.length).slice(0,40)
      .map(t=>({...t,turns:t.turns.slice(-80)}))))
    return true
  }catch{return false}
}
