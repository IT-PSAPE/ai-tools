import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { Button as BaseButton } from '@base-ui/react/button'
export { Dialog } from '@base-ui/react/dialog'
export { Menu } from '@base-ui/react/menu'
export { Composer } from './composer'
export { Image as ImageIcon, ArrowLeft, PanelRight, Download, ArrowUp, BookOpen, ChartNoAxesCombined, ChevronDown, ClipboardCheck, Ellipsis, Menu as MenuIcon, MessageSquare, PanelLeftClose, PanelLeftOpen, Plus, Settings2, SquarePen, UserRound, X, Pin, FolderPlus, ThumbsUp, PencilLine, FileText, Sparkles, Wrench, CircleAlert } from 'lucide-react'

export function Panel({title,description,children}:{title:string;description?:string;children:ReactNode}){
  return <section className="panel"><h2>{title}</h2>{description&&<p className="muted">{description}</p>}<div className="stack">{children}</div></section>
}
export function Button({className,...props}:ComponentPropsWithoutRef<typeof BaseButton>){
  return <BaseButton {...props} className={typeof className==='function'?state=>'button '+className(state):'button '+(className??'')}/>
}
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>}
export function Notice({children}:{children:ReactNode}){return <p role="status" className="notice">{children}</p>}
