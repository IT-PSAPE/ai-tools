import {useEffect,useState} from 'react'
import {Alert,ArrowLeft,Badge,Brain,Button,ChevronRight,CircleCheck,ConfirmDialog,EmptyState,Field,Input,Plus,Segmented,Select,TextArea} from '@psape/ui'
import type {Workspace} from '@psape/domain'
import type {Area} from '@psape/ai'
import {areaLabel} from '../chat/conversations'
import {scopes,type MemoryRecord,type RecordKind} from './model'

const stateLabel={active:'Approved',draft:'Draft',archived:'Archived'} as const
const stateTone={active:'accent',draft:'highlight',archived:undefined} as const

/** Memory lives inside Settings: a list, and an editor that replaces the list (no dialog on a dialog). */
export function MemoryPage({workspace,records,onChange,fromArea,saved,onDirty}:{workspace:Workspace;records:MemoryRecord[];onChange:(records:MemoryRecord[])=>void;fromArea:Area;saved:boolean;onDirty?:(dirty:boolean)=>void}){
 const [scope,setScope]=useState<Area>(fromArea)
 const [show,setShow]=useState<'current'|'archived'>('current')
 const [editing,setEditing]=useState<null|{id:string}>(null)
 const [title,setTitle]=useState('')
 const [body,setBody]=useState('')
 const [kind,setKind]=useState<RecordKind>('Instruction')
 const [removing,setRemoving]=useState(false)
 const [leaving,setLeaving]=useState(false)
 const [notice,setNotice]=useState('')
 // Said on the list after an item is approved, archived, restored or deleted.
 const [done,setDone]=useState('')
 const active=editing?records.find(r=>r.id===editing.id):undefined
 const open=(r?:MemoryRecord)=>{setNotice('');setDone('');setEditing({id:r?.id??''});setTitle(r?.title??'');setBody(r?.body??'');setKind(r?.kind??'Instruction')}
 const changeState=(state:MemoryRecord['state'])=>{
  if(!active)return
  const now=new Date().toISOString()
  onChange(records.map(r=>r.id===active.id?{...r,state,updated:now}:state==='active'&&r.id===active.replaces&&r.scope===active.scope?{...r,state:'archived',updated:now}:r))
  if(state==='draft'){setEditing({id:active.id});setNotice('Restored as a draft. Edit it, then approve it when chat should use it.');return}
  setDone('“'+active.title+'” '+(state==='active'?'is approved, so chat can use it now.':'is archived, so chat won’t use it.'))
  setEditing(null)
 }
 /** Save the form as a draft, or save and approve it in one step, replacing the version it revises. */
 const save=(state:'draft'|'active')=>{
  if(!title.trim()||!body.trim())return
  const now=new Date().toISOString(),replaces=active?.state==='active'?active.id:active?.replaces
  const revision:MemoryRecord={id:active?.state==='draft'?active.id:crypto.randomUUID(),title:title.trim(),body:body.trim(),scope,kind,state,updated:now,replaces}
  onChange([revision,...records.filter(r=>r.id!==revision.id).map(r=>state==='active'&&r.id===replaces&&r.scope===scope?{...r,state:'archived' as const,updated:now}:r)])
  if(state==='active'){setDone('“'+revision.title+'” is approved, so chat can use it now.');setEditing(null);return}
  setEditing({id:revision.id});setTitle(revision.title);setBody(revision.body);setNotice(saved?'Draft saved. Approve it when chat should use it.':'Draft kept for now, but it couldn’t be saved in this browser.')
 }
 const remove=()=>{if(!active)return;onChange(records.filter(r=>r.id!==active.id));setDone('“'+active.title+'” '+(active.state==='draft'?'was discarded.':'was deleted.'));setEditing(null)}
 const list=records.filter(r=>r.scope===scope&&(show==='archived'?r.state==='archived':r.state!=='archived'))
 // An archived item is read-only: restore it as a draft to change it.
 const locked=active?.state==='archived'
 const edited=active&&(title!==active.title||body!==active.body||kind!==active.kind)
 const dirty=!!editing&&(!!edited||!active&&!!(title.trim()||body.trim()))
 useEffect(()=>{onDirty?.(dirty)},[dirty,onDirty])
 useEffect(()=>()=>onDirty?.(false),[onDirty])
 if(editing)return <section className="memory">
  <button className="back-link" onClick={()=>{if(dirty)setLeaving(true);else setEditing(null)}}><ArrowLeft size={15} aria-hidden/>All memory</button>
  <div className="memory-edit-head"><h2>{active?'Review memory':'Add memory'}</h2>{active&&<Badge tone={stateTone[active.state]}>{stateLabel[active.state]}</Badge>}</div>
  <p className="memory-sub">{areaLabel[scope]}{active?.state==='draft'?' · Chat won’t use this until it’s approved.':locked?' · Archived, so chat doesn’t use it. Restore it as a draft to change it.':''}</p>
  <form className="memory-form" onSubmit={e=>{e.preventDefault();save('draft')}}>
   <Field label="Title"><Input required readOnly={locked} maxLength={100} value={title} onChange={e=>setTitle(e.target.value)} placeholder="How to explain exam participation"/></Field>
   <Field label="Type"><Select disabled={locked} value={kind} onChange={e=>setKind(e.target.value as RecordKind)}>{['Instruction','Rubric','Example'].map(k=><option key={k}>{k}</option>)}</Select></Field>
   <Field label="What should the assistant reference?" hint="Write a rule, or paste a de-identified example."><TextArea required readOnly={locked} maxLength={2000} rows={6} value={body} onChange={e=>setBody(e.target.value)}/></Field>
   <div className="memory-actions">
    {active?.state==='active'&&!edited&&<Button variant="ghost" onClick={()=>changeState('archived')}>Archive</Button>}
    {active?.state==='draft'&&<Button variant="ghost" onClick={()=>setRemoving(true)}>Discard draft</Button>}
    {active?.state==='archived'&&<Button variant="ghost" onClick={()=>setRemoving(true)}>Delete</Button>}
    <span className="spacer"/>
    {active?.state==='archived'?<Button onClick={()=>changeState('draft')}>Restore as draft</Button>:<Button variant="secondary" type="submit" disabled={!title.trim()||!body.trim()||!!active&&!edited}>{active?.state==='active'?'Save as new draft':'Save draft'}</Button>}
    {active?.state==='draft'&&!edited&&<Button onClick={()=>changeState('active')}>Approve for chat</Button>}
    {active?.state!=='archived'&&(!active||edited)&&<Button disabled={!title.trim()||!body.trim()} onClick={()=>save('active')}>Save and approve</Button>}
   </div>
   <p className="memory-hint" role="status">{edited?'':notice}</p>
  </form>
  <ConfirmDialog open={leaving} danger title="Discard your changes?" confirm="Discard changes" text="What you’ve typed here hasn’t been saved." onConfirm={()=>setEditing(null)} onClose={()=>setLeaving(false)}/>
  <ConfirmDialog open={removing} danger title={active?.state==='draft'?'Discard this draft?':'Delete this memory?'} confirm={active?.state==='draft'?'Discard':'Delete'}
   text="Chat won’t see it, and it can’t be brought back." onConfirm={remove} onClose={()=>setRemoving(false)}/>
 </section>
 return <section className="memory">
  <div className="memory-head"><div><h2>Memory</h2><p className="memory-sub">Approved guidance and examples that chat can use.</p></div><Button onClick={()=>open()}><Plus size={15} aria-hidden/>Add memory</Button></div>
  <div className="memory-toolbar">
   {scopes(workspace).length>1&&<Segmented label="Memory area" value={scope} options={scopes(workspace).map(a=>({value:a,label:areaLabel[a]}))} onChange={setScope}/>}
   <Segmented label="Show" value={show} options={[{value:'current',label:'Current'},{value:'archived',label:'Archived'}]} onChange={v=>{setShow(v);setDone('')}}/>
  </div>
  <p className="memory-done" role="status">{done&&<><CircleCheck size={15} aria-hidden/>{done}</>}</p>
  {!saved&&<Alert>This browser can’t save memory. Changes will be lost when you reload.</Alert>}
  {list.length?<ul className="memory-list">{list.map(r=><li key={r.id}><button className="memory-row" onClick={()=>open(r)}>
   <span className="memory-row-text"><strong>{r.title}</strong><small>{r.kind}</small></span><Badge tone={stateTone[r.state]}>{stateLabel[r.state]}</Badge><ChevronRight size={16} aria-hidden/>
  </button></li>)}</ul>
  :<EmptyState icon={<Brain size={22}/>} title={show==='archived'?'Nothing archived':'No memory for '+areaLabel[scope].toLowerCase()+' yet'}>{show==='archived'?'Archived items aren’t used in chat.':'Add an instruction, rubric or example. Corrections you make in chat also land here as drafts.'}</EmptyState>}
 </section>
}
