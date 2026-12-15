import {useRef,useState} from 'react'
import {Button,Dialog,Field,Plus,X} from '@psape/ui'
import type {Workspace} from '@psape/domain'
import type {Area} from '@psape/ai'
import {areaLabel} from '../chat/conversations'
import {scopes,type MemoryRecord,type RecordKind} from './model'

export function MemoryPage({workspace,records,onChange,onBack,fromArea,saved}:{workspace:Workspace;records:MemoryRecord[];onChange:(records:MemoryRecord[])=>void;onBack?:()=>void;fromArea:Area;saved:boolean}){
 const [scope,setScope]=useState<Area>(fromArea)
 const [selection,setSelection]=useState('')
 const [open,setOpen]=useState(false)
 const [archive,setArchive]=useState(false)
 const [title,setTitle]=useState('')
 const [body,setBody]=useState('')
 const [kind,setKind]=useState<RecordKind>('Instruction')
 const trigger=useRef<HTMLElement|null>(null)
 const active=records.find(r=>r.id===selection)
 const select=(r?:MemoryRecord)=>{trigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;setSelection(r?.id??'');setTitle(r?.title??'');setBody(r?.body??'');setKind(r?.kind??'Instruction');setOpen(true)}
 const changeState=(state:MemoryRecord['state'])=>{
  if(!active)return
  onChange(records.map(r=>r.id===active.id?{...r,state,updated:new Date().toISOString()}:state==='active'&&r.id===active.replaces&&r.scope===active.scope?{...r,state:'archived',updated:new Date().toISOString()}:r))
  setOpen(false)
 }
 const list=records.filter(r=>r.scope===scope&&(archive?r.state==='archived':r.state!=='archived'))
 const edited=active&&(title!==active.title||body!==active.body||kind!==active.kind)
 return <section className="memory-page">
  <header className="studio-head"><div><h2>Memory</h2><p>Guidance and examples for chat.</p></div><button className="studio-primary" onClick={()=>select()}><Plus size={16} aria-hidden/>Add memory</button></header>
  <div className="memory-toolbar">
    {scopes(workspace).length>1&&<label><span className="sr-only">Memory area</span><select value={scope} onChange={e=>setScope(e.target.value as Area)}>{scopes(workspace).map(a=><option key={a} value={a}>{areaLabel[a]}</option>)}</select></label>}
    <button className="quiet-button" aria-pressed={archive} onClick={()=>setArchive(v=>!v)}>{archive?'Show current':'Show archived'}</button>
  </div>
  {!saved&&<p role="alert" className="workbook-error">Browser storage is unavailable. Changes will disappear on refresh.</p>}
  {list.length?<ul className="memory-records">{list.map(r=><li key={r.id}><button className="memory-record" onClick={()=>select(r)}><span><strong>{r.title}</strong><small>{r.kind}</small></span><span className="memory-row-state"><small>{r.state==='active'?'Approved':r.state==='draft'?'Draft':'Archived'}</small><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none"><path d="m6 4 4 4-4 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg></span></button></li>)}</ul>:
    <div className="memory-empty"><strong>{archive?'No archived entries':'No memory for '+areaLabel[scope].toLowerCase()}</strong><p>{archive?'Archived items won’t be used in chat.':'Add an instruction, rubric or example when chat needs something to refer to.'}</p></div>}
  <footer className="memory-foot"><span>Saved in this browser only.</span>{onBack&&<button className="text-action" onClick={onBack}>Return to conversation</button>}</footer>
  <Dialog.Root open={open} onOpenChange={setOpen}>
   <Dialog.Portal><Dialog.Backdrop className="overlay memory-edit-backdrop"/><Dialog.Popup className="memory-dialog" finalFocus={trigger}>
    <div className="insight-head"><Dialog.Title>{active?'Review memory':'Add memory'}</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close memory editor"><X size={18}/></Dialog.Close></div>
    <Dialog.Description className="memory-dialog-description">{areaLabel[scope]} · {active?.state==='active'?'Approved':active?.state==='archived'?'Archived':'Draft'}</Dialog.Description>
    <form className="stack memory-form" onSubmit={e=>{
     e.preventDefault();if(!title.trim()||!body.trim())return
     const revision:MemoryRecord={id:active?.state==='draft'?active.id:crypto.randomUUID(),title:title.trim(),body:body.trim(),scope,kind,state:'draft',updated:new Date().toISOString(),replaces:active?.state==='active'?active.id:active?.replaces}
     onChange([revision,...records.filter(r=>r.id!==revision.id)]);setSelection(revision.id);setTitle(revision.title);setBody(revision.body)
    }}>
     <Field label="Title"><input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Explain exam participation"/></Field>
     <Field label="Type"><select value={kind} onChange={e=>setKind(e.target.value as RecordKind)}>{['Instruction','Rubric','Example'].map(k=><option key={k}>{k}</option>)}</select></Field>
     <Field label="What should the assistant reference?"><textarea required maxLength={2000} rows={5} value={body} onChange={e=>setBody(e.target.value)} placeholder="Write a rule or paste a de-identified example."/></Field>
     <div className="memory-form-actions"><Button className="secondary" type="submit" disabled={!title.trim()||!body.trim()||!!active&&!edited}>{active?.state==='active'?'Save revision as draft':'Save draft'}</Button>
       {active?.state==='draft'&&<Button type="button" disabled={!!edited} onClick={()=>changeState('active')}>Approve for chat</Button>}
       {active?.state==='active'&&<Button type="button" className="secondary" onClick={()=>changeState('archived')}>Archive</Button>}
     </div>
    </form>
   </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
 </section>
}
