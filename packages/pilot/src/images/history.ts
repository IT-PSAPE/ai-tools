import type {Workspace} from '@psape/domain'

export type Aspect='square'|'portrait'|'wide'
export type ImageTrial={id:string;prompt:string;aspect:Aspect;style:string;referenceName?:string;pending?:boolean}
const key=(workspace:Workspace)=>'psape:images:v1:'+workspace
export function loadImagesHistory(workspace:Workspace):ImageTrial[]{
 try{
  const saved:unknown=JSON.parse(localStorage.getItem(key(workspace))??'[]')
  if(!Array.isArray(saved))return []
  return saved.slice(0,30).flatMap(row=>row&&typeof row.id==='string'&&typeof row.prompt==='string'&&
   typeof row.style==='string'&&['square','portrait','wide'].includes(row.aspect)?[{
    id:row.id,prompt:row.prompt,style:row.style,aspect:row.aspect,
    referenceName:typeof row.referenceName==='string'?row.referenceName:undefined,
   }]:[])
 }catch{return []}
}
export function saveImagesHistory(workspace:Workspace,items:ImageTrial[]):boolean{
 try{localStorage.setItem(key(workspace),JSON.stringify(items.filter(i=>!i.pending).slice(0,30)));return true}
 catch{return false}
}
