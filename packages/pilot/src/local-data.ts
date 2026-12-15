import type {Workspace} from '@psape/domain'

/** Page data that should survive a reload: workbook entries and education rows. Kept in this browser only. */
const key=(name:string,workspace:Workspace)=>'psape:'+name+':v1:'+workspace

export function loadLocal<T>(name:string,workspace:Workspace,valid:(value:unknown)=>value is T,fallback:()=>T):T{
  try{
    const raw=localStorage.getItem(key(name,workspace))
    if(raw===null)return fallback()
    const value:unknown=JSON.parse(raw)
    return valid(value)?value:fallback()
  }catch{return fallback()}
}

export function saveLocal(name:string,workspace:Workspace,value:unknown):boolean{
  try{localStorage.setItem(key(name,workspace),JSON.stringify(value));return true}catch{return false}
}

const cell=(v:unknown)=>typeof v==='number'||typeof v==='string'||(typeof v==='object'&&v!==null&&typeof (v as {formula?:unknown}).formula==='string')
export const isGrid=<T,>(v:unknown):v is T=>Array.isArray(v)&&v.length<=2000&&v.every(r=>Array.isArray(r)&&r.length<=40&&r.every(cell))
export const isEducation=<T,>(v:unknown):v is T=>Array.isArray(v)&&v.length<=2000&&v.every(r=>typeof r==='object'&&r!==null
  &&typeof (r as Record<string,unknown>).week==='string'&&typeof (r as Record<string,unknown>).cohort==='string'
  &&['expected','attended','due','submitted'].every(k=>typeof (r as Record<string,unknown>)[k]==='number'))
export const isReview=<T,>(v:unknown):v is T=>{
  if(v===null)return true
  if(typeof v!=='object')return false
  const r=v as Record<string,unknown>
  return typeof r.lesson==='string'&&r.lesson.length<=20000&&typeof r.editing==='boolean'&&Array.isArray(r.rows)&&r.rows.length<=20
    &&r.rows.every(x=>typeof x==='object'&&x!==null&&typeof (x as Record<string,unknown>).id==='string'&&typeof (x as Record<string,unknown>).evidence==='string'
      &&[undefined,0,1,2].includes((x as Record<string,unknown>).level as number))
}
