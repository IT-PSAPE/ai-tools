import { useState } from 'react'
import { Button, Field, Notice } from '@psape/ui'
import type { Workspace } from '@psape/domain'
import type { Area } from '@psape/ai'
import { areaLabel } from '../chat/conversations'
import { scopes, type MemoryRecord, type RecordKind } from './model'

export function MemoryPage({workspace,records,onChange,onBack,fromArea,saved}:{workspace:Workspace;records:MemoryRecord[];onChange:(records:MemoryRecord[])=>void;onBack:()=>void;fromArea:Area;saved:boolean}){
 const [scope,setScope]=useState<Area>(fromArea)
 const [selection,setSelection]=useState<string>('')
 const [title,setTitle]=useState('')
 const [body,setBody]=useState('')
 const [kind,setKind]=useState<RecordKind>('Instruction')
 const [message,setMessage]=useState('')
 const active=records.find(r=>r.id===selection)
 const select=(r?:MemoryRecord)=>{setSelection(r?.id??'');setTitle(r?.title??'');setBody(r?.body??'');setKind(r?.kind??'Instruction');setMessage('')}
 const changeState=(state:MemoryRecord['state'])=>{
  if(!active)return
  onChange(records.map(r=>r.id===active.id?{...r,state,updated:new Date().toISOString()}:state==='active'&&r.id===active.replaces&&r.scope===active.scope ? {...r,state:'archived',updated:new Date().toISOString()} :r))
  setTitle(active.title);setBody(active.body);setKind(active.kind)
  setMessage(state==='active'?'Approved. New chats in this area can use this version.':'Removed from chat guidance.')
 }
 return <div className="memory-layout">
  <div className="detail-head"><div><p className="eyebrow">AI context</p><h1>Memory</h1><p>Write guidance, review it, and decide what chat can use.</p></div><Button className="secondary" onClick={onBack}>Back to chat</Button></div>
  <div className="memory-grid">
   <section className="panel memory-list" aria-label="Memory records"><div className="detail-actions"><div><h2>Library</h2><p className="muted">Only approved records are active.</p></div><Button onClick={()=>select()}>New entry</Button></div>
    {scopes(workspace).length>1&&<Field label="Memory area"><select value={scope} onChange={e=>{setScope(e.target.value as Area);select()}}>{scopes(workspace).map(a=><option key={a} value={a}>{areaLabel[a]}</option>)}</select></Field>}
    <ol>{records.filter(r=>r.scope===scope).map(r=><li key={r.id}><button className="memory-row" aria-pressed={selection===r.id} onClick={()=>select(r)}><span><strong>{r.title}</strong><small>{r.kind} · {areaLabel[r.scope]}</small></span><span className={'memory-state '+r.state}>{r.state==='active'?'Approved':r.state==='draft'?'Draft':'Archived'}</span></button></li>)}</ol>
    {!records.some(r=>r.scope===scope)&&<p className="muted empty-memory">No entries yet. Add an instruction, rubric or example.</p>}
   </section>
   <section className="panel">
    <div className="detail-actions"><div><h2>{active?'Review entry':'New memory entry'}</h2><p className="muted">{areaLabel[scope]} · {active?.state==='active'?'Approved':'Review before use'}</p></div></div>
    <form className="stack" onSubmit={e=>{
     e.preventDefault();if(!title.trim()||!body.trim())return
     const revision:MemoryRecord={id:active?.state==='draft'?active.id:crypto.randomUUID(),title:title.trim(),body:body.trim(),scope,kind,state:'draft',updated:new Date().toISOString(),replaces:active?.state==='active'?active.id:active?.replaces}
     onChange([revision,...records.filter(r=>r.id!==revision.id)]);setSelection(revision.id);setMessage('Saved as draft. Chat won’t use it until you approve it.')
    }}>
     <Field label="Title"><input required maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. Explain exam participation"/></Field>
     <Field label="Type"><select value={kind} onChange={e=>setKind(e.target.value as RecordKind)}>{['Instruction','Rubric','Example'].map(k=><option key={k}>{k}</option>)}</select></Field>
     <Field label="What should the assistant reference?"><textarea required maxLength={2000} rows={7} value={body} onChange={e=>setBody(e.target.value)} placeholder="Describe the rule or paste a de-identified example."/></Field>
     <div className="actions"><Button type="submit" disabled={!title.trim()||!body.trim()}>{active?.state==='active'?'Save revision as draft':'Save draft'}</Button>
     {active?.state==='draft'&&<Button className="secondary" type="button" disabled={active.title!==title||active.body!==body||active.kind!==kind} onClick={()=>changeState('active')}>Approve for chat</Button>}
     {active?.state==='active'&&<Button className="secondary" type="button" onClick={()=>changeState('archived')}>Archive</Button>}</div>
     {message&&<Notice>{message}</Notice>}{!saved&&<Notice>Browser storage is unavailable. Changes will disappear on refresh.</Notice>}
    </form>
   </section>
  </div>
  <p className="muted">Pilot storage: this browser and this app only. Approved entries are reference material, not model training. Don’t enter private member information.</p>
 </div>
}
