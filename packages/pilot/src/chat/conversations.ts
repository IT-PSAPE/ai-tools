import type { Workspace } from '@psape/domain'
import type { Area, Artifact } from '@psape/ai'

export type Step={label:string;ok:boolean}
export type Turn={id:string;prompt:string;response?:string;failed?:boolean;stopped?:boolean;steps?:Step[];documents?:Artifact[];tokens?:number;guidance?:string[];saved?:'example'|'correction'}
export type Thread={id:string;workspace:Workspace;area:Area;turns:Turn[];title?:string;pinned?:boolean;archived?:boolean;projectId?:string}
export type Project={id:string;name:string}
export const defaultArea=(workspace:Workspace):Area=>workspace==='moev'?'lesson':'exam'
export const titleOf=(thread:Thread)=>thread.title?.trim()||thread.turns[0]?.prompt||'New chat'
export const areaLabel={lesson:'Lesson',exam:'Exam',education:'Education'}
export function makeThread(workspace:Workspace,area=defaultArea(workspace)):Thread{
  return {id:crypto.randomUUID(),workspace,area,turns:[]}
}

export type ThreadAction={type:'rename';title:string}|{type:'pin'|'unpin'|'archive'|'restore'|'delete'}|{type:'move';projectId?:string}
/** Apply a chat-management action. Pinned chats are unpinned when archived; deleting removes the chat. */
export function applyThreadAction(threads:Thread[],id:string,action:ThreadAction):Thread[]{
  if(action.type==='delete')return threads.filter(t=>t.id!==id)
  return threads.map(t=>t.id!==id?t:
    action.type==='rename'?{...t,title:action.title.trim().slice(0,80)||undefined}:
    action.type==='pin'?{...t,pinned:true,archived:false}:
    action.type==='unpin'?{...t,pinned:false}:
    action.type==='archive'?{...t,archived:true,pinned:false}:
    action.type==='restore'?{...t,archived:false}:
    action.type==='move'?{...t,projectId:action.projectId}:t)
}
/** Group saved chats for the sidebar: pinned first, then each project, then recent, with archived kept apart. */
export function sidebarGroups(threads:Thread[],projects:Project[]){
  const live=threads.filter(t=>t.turns.length)
  const open=live.filter(t=>!t.archived)
  return {
    pinned:open.filter(t=>t.pinned),
    projects:projects.map(project=>({project,threads:open.filter(t=>!t.pinned&&t.projectId===project.id)})),
    recent:open.filter(t=>!t.pinned&&(!t.projectId||!projects.some(p=>p.id===t.projectId))),
    archived:live.filter(t=>t.archived),
  }
}

const key=(workspace:Workspace)=>'psape:chats:v1:'+workspace
const str=(v:unknown)=>typeof v==='string'?v:undefined
export function loadChats(workspace:Workspace):Thread[]{
  try{
    const saved:unknown=JSON.parse(localStorage.getItem(key(workspace))??'[]')
    if(!Array.isArray(saved))return []
    return saved.slice(0,90).flatMap(row=>{
      if(!row||row.workspace!==workspace||typeof row.id!=='string'||!Array.isArray(row.turns)||
        (workspace==='moev'?row.area!=='lesson':!['exam','education'].includes(row.area)))return []
      const turns:Turn[]=row.turns.slice(-80).filter((turn:Turn)=>turn&&typeof turn.id==='string'&&typeof turn.prompt==='string')
        .map((turn:Turn)=>({id:turn.id,prompt:turn.prompt,response:str(turn.response),failed:!turn.response,stopped:!turn.response&&turn.stopped===true||undefined,
          steps:Array.isArray(turn.steps)?turn.steps.filter(s=>s&&typeof s.label==='string').map(s=>({label:s.label,ok:!!s.ok})):undefined,
          documents:Array.isArray(turn.documents)?turn.documents.filter(d=>d&&d.kind==='document'&&typeof d.title==='string'&&Array.isArray(d.sections)):undefined,
          tokens:typeof turn.tokens==='number'?turn.tokens:undefined,
          guidance:Array.isArray(turn.guidance)?turn.guidance.filter((g:unknown)=>typeof g==='string'):undefined,
          saved:turn.saved==='example'||turn.saved==='correction'?turn.saved:undefined}))
      return turns.length?[{id:row.id,workspace,area:row.area,turns,title:str(row.title),pinned:row.pinned===true,archived:row.archived===true,projectId:str(row.projectId)}]:[]
    })
  }catch{return []}
}
export function saveChats(workspace:Workspace,threads:Thread[]):boolean{
  try{
        // Past 60 chats the oldest unpinned ones go first; pinned chats are always kept.
    const used=threads.filter(t=>t.turns.length),room=Math.max(0,60-used.filter(t=>t.pinned).length)
    const keep=new Set([...used.filter(t=>t.pinned),...used.filter(t=>!t.pinned).slice(0,room)])
    localStorage.setItem(key(workspace),JSON.stringify(used.filter(t=>keep.has(t))
      .map(t=>({...t,turns:t.turns.slice(-80)}))))
    return true
  }catch{return false}
}
const projectKey=(workspace:Workspace)=>'psape:projects:v1:'+workspace
export function loadProjects(workspace:Workspace):Project[]{
  try{
    const saved:unknown=JSON.parse(localStorage.getItem(projectKey(workspace))??'[]')
    return Array.isArray(saved)?saved.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string').slice(0,30):[]
  }catch{return []}
}
export function saveProjects(workspace:Workspace,projects:Project[]){
  try{localStorage.setItem(projectKey(workspace),JSON.stringify(projects));return true}catch{return false}
}
