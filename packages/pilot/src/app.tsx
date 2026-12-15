import {Component,lazy,Suspense,useRef,useState,type ReactNode} from 'react'
import type {Workspace} from '@psape/domain'
import type {Area} from '@psape/ai'
import {AppShell,type ShellProfile,type View} from './navigation'
import {ChatPage} from './chat/chat-page'
import {makeThread,type Thread,type Turn} from './chat/conversations'
import {eligible,loadMemory,storageKey,type MemoryRecord} from './memory/model'
import type { ImageTrial } from './images/image-studio'
import type { WorkbookSnapshot } from './workbooks/workbook-page'
import {fixture,type Value} from './workbooks/model'
import './styles.css'

const loadBook=()=>import('./workbooks/workbook-page')
const loadMemoryPage=()=>import('./memory/memory-page')
const loadEV=()=>import('./workspaces/moev')
const loadED=()=>import('./workspaces/moed')
const loadImages=()=>import('./images/image-studio')
const Images=lazy(()=>loadImages().then(m=>({default:m.ImageStudio})))
const loaders={images:loadImages,tracking:loadBook,memory:loadMemoryPage,feedback:loadEV,education:loadED}
const Book=lazy(()=>loadBook().then(m=>({default:m.WorkbookPage})))
const Memory=lazy(()=>loadMemoryPage().then(m=>({default:m.MemoryPage})))
const Feedback=lazy(()=>loadEV().then(m=>({default:m.LessonFeedback})))
const Education=lazy(()=>loadED().then(m=>({default:m.Education})))
class ToolBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?<div className="panel" role="alert">This tool couldn’t open. You can still return to chat. Reload the preview if it keeps failing.</div>:this.props.children}
}
export function App({workspace,profile}:{workspace:Workspace;profile?:ShellProfile}){
 const [view,setView]=useState<View>('chat')
 const [fromChat,setFromChat]=useState(false)
 const [desktopOpen,setDesktopOpen]=useState(true)
 const [mobileOpen,setMobileOpen]=useState(false)
 const [threads,setThreads]=useState<Thread[]>(()=>[makeThread(workspace)])
 const [selected,setSelected]=useState('')
 const [memory,setMemory]=useState<MemoryRecord[]>(()=>loadMemory(workspace))
 const [saved,setSaved]=useState(true)
 const [images,setImages]=useState<ImageTrial[]>([])
 const workbook=useRef<WorkbookSnapshot|undefined>(undefined)
 const [entries,setEntries]=useState<Value[][]>(()=>fixture(workspace))
 const current=threads.find(t=>t.id===selected)??threads[0]
 const update=(id:string,fn:(t:Thread)=>Thread)=>setThreads(ts=>ts.map(t=>t.id===id?fn(t):t))
 const finish=(threadId:string,id:string,result:Pick<Turn,'response'|'failed'>)=>update(threadId,t=>({...t,turns:t.turns.map(u=>u.id===id?{...u,...result}:u)}))
 const selectChat=(id:string)=>{setSelected(id);setView('chat');setMobileOpen(false)}
 const addChat=()=>{
   if(!current.turns.length){selectChat(current.id);return}
   const t=makeThread(workspace,current.area)
   setThreads(ts=>[t,...ts]);selectChat(t.id)
 }
 const warm=(v:View)=>{if(v in loaders)void loaders[v as keyof typeof loaders]().catch(()=>{})}
 const changeView=(v:View,contextual=false)=>{warm(v);setFromChat(contextual);setView(v);setMobileOpen(false)}
 const returnToConversation=fromChat?()=>selectChat(current.id):undefined
 const approved=eligible(memory,current.area)
 const area=(value:Area)=>update(current.id,t=>({...t,area:value}))
 const persist=(value:MemoryRecord[])=>{setMemory(value);try{localStorage.setItem(storageKey(workspace),JSON.stringify(value));setSaved(true)}catch{setSaved(false)}}
 return <AppShell nav={{workspace,view,threads:threads.filter(t=>t.turns.length),activeId:current.id,newChat:addChat,changeView,selectChat,warm,profile}}
 open={desktopOpen} changeOpen={()=>setDesktopOpen(v=>!v)} mobileOpen={mobileOpen} changeMobile={setMobileOpen}>
  {controls=>view==='tracking'?<ToolBoundary><Suspense fallback={<div className="workbook-command">{controls}<p role="status">Opening workbook…</p></div>}><Book workspace={workspace} entryRows={entries} onApply={setEntries} snapshot={workbook} navigationControls={controls}/></Suspense></ToolBoundary>:view==='chat'?<ChatPage key={current.id} thread={current} setArea={area}
   guidance={approved.map(r=>r.kind+': '+r.title+'\n'+r.body).join('\n\n')} memoryTitles={approved.map(r=>r.title)}
   onMemory={()=>changeView('memory',true)} onImages={()=>changeView('images',true)} onTurn={u=>update(current.id,t=>({...t,turns:[...t.turns,u]}))} onFinish={(id,value)=>finish(current.id,id,value)}/>:
  view==='images'?<ToolBoundary><Suspense fallback={<p className="book-loading" role="status">Opening Images…</p>}><Images images={images} onAdd={image=>setImages(prev=>[image,...prev].slice(0,12))} onBack={returnToConversation}/></Suspense></ToolBoundary>:
  <div className={'tool-view stack '+(view==='memory'||view==='settings'?'wide-view':'')}><ToolBoundary key={view}><Suspense fallback={<div className="panel" role="status">Opening {view}…</div>}>
   {view==='settings'||view==='memory'?<section className="settings-surface" aria-label="Settings">
    <header><h1>Settings</h1><nav aria-label="Settings sections">
     <button aria-current={view==='settings'?'page':undefined} onClick={()=>changeView('settings')}>Account</button>
     <button aria-current={view==='memory'?'page':undefined} onClick={()=>changeView('memory',fromChat)}>Memory</button>
    </nav></header>
    {view==='settings'?<div className="settings-account"><h2>{profile?.name??'Local preview'}</h2><p>{profile?'Current profile':'No account is connected in this preview.'}</p></div>:<Memory workspace={workspace} records={memory} onChange={persist} saved={saved} fromArea={current.area} onBack={returnToConversation}/>}
   </section>:view==='feedback'&&workspace==='moev'?<Feedback/>:view==='education'&&workspace==='moed'?<Education/>:null}
  </Suspense></ToolBoundary></div>}
 </AppShell>
}
