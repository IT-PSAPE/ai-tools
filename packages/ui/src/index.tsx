import type { ButtonHTMLAttributes, ReactNode } from 'react'
export function Panel({title,description,children}:{title:string;description?:string;children:ReactNode}){
  return <section className="panel"><h2>{title}</h2>{description&&<p className="muted">{description}</p>}<div className="stack">{children}</div></section>
}
export function Button(props:ButtonHTMLAttributes<HTMLButtonElement>){return <button {...props} className={'button '+(props.className??'')}/>}
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>}
export function Notice({children}:{children:ReactNode}){return <p role="status" className="notice">{children}</p>}
