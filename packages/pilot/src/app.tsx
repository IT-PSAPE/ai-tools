import {Component,lazy,Suspense,useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import type {Workspace} from '@psape/domain'
import {createAssistant,createLocalProvider,createProxyProvider,proxyStatus,type Area,type ModelProvider} from '@psape/ai'
import {AppShell,type ShellProfile,type View} from './navigation'
import {ChatPage} from './chat/chat-page'
import {applyThreadAction,loadChats,loadProjects,makeThread,saveChats,saveProjects,type Project,type Thread,type ThreadAction,type Turn} from './chat/conversations'
import {asGuidance,eligible,feedbackDraft,loadMemory,storageKey,type MemoryRecord} from './memory/model'
import {loadImagesHistory,saveImagesHistory,type ImageTrial} from './images/history'
import type { WorkbookSnapshot } from './workbooks/workbook-page'
import {fixture,ministryData,type Value} from './workbooks/model'
import {SettingsDialog,type SettingsSection} from './settings-dialog'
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
/** Use the hosted model when the app's server has one configured; otherwise the offline demo provider. */
function useModel(workspace:Workspace,override?:ModelProvider){
 const [model,setModel]=useState<ModelProvider>(()=>override??createLocalProvider())
 useEffect(()=>{
  if(override)return
  let live=true
  void proxyStatus().then(s=>{if(live&&s.configured)setModel(createProxyProvider({app:workspace,label:s.model}))})
  return()=>{live=false}
 },[workspace,override])
 return model
}
export function App({workspace,profile,model:modelOverride}:{workspace:Workspace;profile?:ShellProfile;model?:ModelProvider}){
 const [view,setView]=useState<View>('chat')
 const [fromChat,setFromChat]=useState(false)
 const [desktopOpen,setDesktopOpen]=useState(true)
 const [mobileOpen,setMobileOpen]=useState(false)
 const [threads,setThreads]=useState<Thread[]>(()=>[makeThread(workspace),...loadChats(workspace)])
 const [projects,setProjects]=useState<Project[]>(()=>loadProjects(workspace))
 const model=useModel(workspace,modelOverride)
 const [historySaved,setHistorySaved]=useState(true)
 const [settings,setSettings]=useState<SettingsSection|null>(null)
 const settingsTrigger=useRef<HTMLElement|null>(null)
 useEffect(()=>setHistorySaved(saveChats(workspace,threads)),[workspace,threads])
 const [selected,setSelected]=useState('')
 const [memory,setMemory]=useState<MemoryRecord[]>(()=>loadMemory(workspace))
 const [saved,setSaved]=useState(true)
 const [images,setImages]=useState<ImageTrial[]>(()=>loadImagesHistory(workspace))
 const [imageHistorySaved,setImageHistorySaved]=useState(true)
 const imageTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 useEffect(()=>()=>clearTimeout(imageTimer.current),[])
 useEffect(()=>setImageHistorySaved(saveImagesHistory(workspace,images)),[workspace,images])
 const startImage=(image:ImageTrial)=>{
   if(imageTimer.current!==undefined)return
   setImages(prev=>[{...image,pending:true},...prev].slice(0,30))
   imageTimer.current=setTimeout(()=>{
     imageTimer.current=undefined
     setImages(prev=>prev.map(i=>i.id===image.id?{...i,pending:false}:i))
   },700)
 }
 const workbook=useRef<WorkbookSnapshot|undefined>(undefined)
 const [entries,setEntries]=useState<Value[][]>(()=>fixture(workspace))
 const current=threads.find(t=>t.id===selected)??threads[0]
 const latest=useRef({entries,memory:[] as MemoryRecord[]})
 const assistant=useMemo(()=>createAssistant({model,
  data:()=>ministryData(workspace,latest.current.entries),
  guidance:a=>asGuidance(latest.current.memory.filter(r=>r.scope===a&&r.state==='active'))}),[model,workspace])
 const update=(id:string,fn:(t:Thread)=>Thread)=>setThreads(ts=>ts.map(t=>t.id===id?fn(t):t))
 const finish=(threadId:string,id:string,result:Partial<Turn>)=>update(threadId,t=>({...t,turns:t.turns.map(u=>u.id===id?{...u,...result}:u)}))
 const selectChat=(id:string)=>{setSelected(id);setView('chat');setMobileOpen(false)}
 const addChat=()=>{
   if(!current.turns.length){selectChat(current.id);return}
   const t=makeThread(workspace,current.area)
   setThreads(ts=>[t,...ts]);selectChat(t.id)
 }
 const warm=(v:View)=>{if(v in loaders)void loaders[v as keyof typeof loaders]().catch(()=>{})}
 const changeView=(v:View,contextual=false)=>{warm(v);setFromChat(contextual);setView(v);setMobileOpen(false)}
 const openSettings=(section:SettingsSection)=>{
   const active=document.activeElement
   settingsTrigger.current=mobileOpen?document.querySelector<HTMLButtonElement>('.mobile-toggle'):active instanceof HTMLElement?active:null
   setMobileOpen(false)
   setSettings(section)
 }
 const returnToConversation=fromChat?()=>selectChat(current.id):undefined
 latest.current={entries,memory}
 const approved=eligible(memory,current.area)
 const threadAction=(id:string,action:ThreadAction)=>{
  setThreads(ts=>{const next=applyThreadAction(ts,id,action);return next.length?next:[makeThread(workspace)]})
  if(action.type==='delete'&&id===current.id){setSelected('');setView('chat')}
 }
 const addProject=(name:string)=>{
  const project={id:crypto.randomUUID(),name:name.trim().slice(0,60)}
  setProjects(ps=>{const next=[...ps,project];saveProjects(workspace,next);return next})
  return project.id
 }
 const area=(value:Area)=>update(current.id,t=>({...t,area:value}))
 const persist=(value:MemoryRecord[])=>{setMemory(value);try{localStorage.setItem(storageKey(workspace),JSON.stringify(value));setSaved(true)}catch{setSaved(false)}}
 const feedback=(turn:Turn,kind:'example'|'correction',correction?:string)=>{
  if(!turn.response)return
  persist([feedbackDraft(current.area,turn.prompt,turn.response,correction),...memory])
  finish(current.id,turn.id,{saved:kind})
 }
 return <><AppShell nav={{workspace,view,threads:threads.filter(t=>t.turns.length),activeId:current.id,newChat:addChat,changeView,selectChat,warm,profile,historySaved,settingsOpen:settings!==null,openSettings:()=>openSettings('account'),projects,onThread:threadAction,addProject}}
 open={desktopOpen} changeOpen={()=>setDesktopOpen(v=>!v)} mobileOpen={mobileOpen} changeMobile={setMobileOpen}>
  {controls=>view==='tracking'?<ToolBoundary><Suspense fallback={<div className="workbook-command">{controls}<p role="status">Opening workbook…</p></div>}><Book workspace={workspace} entryRows={entries} onApply={setEntries} snapshot={workbook} navigationControls={controls}/></Suspense></ToolBoundary>:view==='chat'?<ChatPage key={current.id} thread={current} setArea={area}
   guidance={approved.map(r=>r.kind+': '+r.title+'\n'+r.body).join('\n\n')} memoryTitles={approved.map(r=>r.title)}
   provider={assistant} live={model.live} modelLabel={model.label} timeoutMs={model.live?60000:8000} onFeedback={feedback}
   onMemory={()=>openSettings('memory')} onImages={()=>changeView('images',true)} onTurn={u=>update(current.id,t=>({...t,turns:[...t.turns,u]}))} onFinish={(id,value)=>finish(current.id,id,value)}/>:
  view==='images'?<ToolBoundary><Suspense fallback={<p className="book-loading" role="status">Opening Images…</p>}><Images images={images} onAdd={startImage} historySaved={imageHistorySaved} onBack={returnToConversation}/></Suspense></ToolBoundary>:
  <div className="tool-view stack"><ToolBoundary key={view}><Suspense fallback={<div className="panel" role="status">Opening {view}…</div>}>
   {view==='feedback'&&workspace==='moev'?<Feedback model={model} guidance={asGuidance(memory.filter(r=>r.scope==='lesson'&&r.state==='active'))}/>:view==='education'&&workspace==='moed'?<Education/>:null}
  </Suspense></ToolBoundary></div>}
 </AppShell>
 <SettingsDialog section={settings} profile={profile} model={model} onSection={setSettings} onClose={()=>setSettings(null)} trigger={settingsTrigger}>
  <ToolBoundary><Suspense fallback={<p role="status">Opening Memory…</p>}>
   <Memory workspace={workspace} records={memory} onChange={persist} saved={saved} fromArea={current.area}/>
  </Suspense></ToolBoundary>
 </SettingsDialog></>
}
