import {Component,lazy,Suspense,useEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {demoEducation,educationRows,type EducationRow,type Workspace} from '@psape/domain'
import {createAssistant,createLocalProvider,createProxyProvider,proxyStatus,type Area,type ModelProvider} from '@psape/ai'
import {ArchiveRestore,Badge,Button,CircleAlert,EmptyState} from '@psape/ui'
import {AppShell,PageHeader,toolLabels,type ProjectAction,type ShellProfile,type View} from './navigation'
import {ChatPage,stopReplies} from './chat/chat-page'
import {applyThreadAction,loadChats,loadProjects,makeThread,saveChats,saveProjects,type Project,type Thread,type ThreadAction,type Turn} from './chat/conversations'
import {asGuidance,eligible,feedbackDraft,loadMemory,storageKey,type MemoryRecord} from './memory/model'
import {loadImagesHistory,saveImagesHistory,type ImageTrial} from './images/history'
import type {EntryDraft,WorkbookSnapshot} from './workbooks/workbook-page'
import type {LessonReview} from './workspaces/moev'
import type {Cell} from './entry-table'
import {isEducation,isGrid,isReview,loadLocal,saveLocal} from './local-data'
import {fixture,ministryData,validated,type Value} from './workbooks/model'
import {SettingsDialog,type SettingsSection} from './settings-dialog'
import './styles.css'

const loadBook=()=>import('./workbooks/workbook-page')
const loadMemoryPage=()=>import('./memory/memory-page')
const loadEV=()=>import('./workspaces/moev')
const loadED=()=>import('./workspaces/moed')
const loadImages=()=>import('./images/image-studio')
const loaders={images:loadImages,tracking:loadBook,feedback:loadEV,education:loadED}
const Images=lazy(()=>loadImages().then(m=>({default:m.ImageStudio})))
const Book=lazy(()=>loadBook().then(m=>({default:m.WorkbookPage})))
const Memory=lazy(()=>loadMemoryPage().then(m=>({default:m.MemoryPage})))
const Feedback=lazy(()=>loadEV().then(m=>({default:m.LessonFeedback})))
const Education=lazy(()=>loadED().then(m=>({default:m.Education})))

class ToolBoundary extends Component<{children:ReactNode;onReset?:()=>void;header?:ReactNode},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){
  if(!this.state.failed)return this.props.children
  return <>{this.props.header}<div className="work-body narrow"><EmptyState icon={<CircleAlert size={22}/>} title="This page couldn’t open"
   action={this.props.onReset&&<Button variant="secondary" onClick={this.props.onReset}>Back to chat</Button>}>Your chats are safe. Go back to chat, or reload the page if it keeps happening.</EmptyState></div></>
 }
}
const Loading=({label}:{label:string})=><div className="page-loading" role="status"><span className="dots" aria-hidden><i/><i/><i/></span>{label}</div>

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
const startingEducation=()=>{const [head,...lines]=demoEducation.split('\n');const keys=head.split(',');return educationRows(lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],v.trim()]))))}

export function App({workspace,profile,model:modelOverride}:{workspace:Workspace;profile?:ShellProfile;model?:ModelProvider}){
 const [view,setView]=useState<View>('chat')
 const [desktopOpen,setDesktopOpen]=useState(true)
 const [mobileOpen,setMobileOpen]=useState(false)
 const [threads,setThreads]=useState<Thread[]>(()=>[makeThread(workspace),...loadChats(workspace)])
 const [projects,setProjects]=useState<Project[]>(()=>loadProjects(workspace))
 const model=useModel(workspace,modelOverride)
 const [historySaved,setHistorySaved]=useState(true)
 const [settings,setSettings]=useState<SettingsSection|null>(null)
 const [memoryDirty,setMemoryDirty]=useState(false)
 const settingsTrigger=useRef<HTMLElement|null>(null)
 useEffect(()=>setHistorySaved(saveChats(workspace,threads)),[workspace,threads])
 // Menus and dialogs render outside the shell, so the skin goes on the document too.
 useEffect(()=>{document.documentElement.dataset.app=workspace},[workspace])
 const [selected,setSelected]=useState('')
 const [starter,setStarter]=useState<{id:string;prompt:string}|null>(null)
 const [review,setReview]=useState<LessonReview|null>(()=>workspace==='moev'?loadLocal('review',workspace,isReview<LessonReview|null>,()=>null):null)
 useEffect(()=>{if(workspace==='moev')saveLocal('review',workspace,review)},[workspace,review])
 const [memory,setMemory]=useState<MemoryRecord[]>(()=>loadMemory(workspace))
 const [saved,setSaved]=useState(true)
 const [images,setImages]=useState<ImageTrial[]>(()=>loadImagesHistory(workspace))
 const [imageHistorySaved,setImageHistorySaved]=useState(true)
 const [education,setEducation]=useState<EducationRow[]>(()=>loadLocal('education',workspace,isEducation<EducationRow[]>,startingEducation))
 const imageTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 useEffect(()=>()=>clearTimeout(imageTimer.current),[])
 useEffect(()=>setImageHistorySaved(saveImagesHistory(workspace,images)),[workspace,images])
 const startImage=(image:ImageTrial)=>{
   if(imageTimer.current!==undefined)return
   setImages(prev=>[{...image,pending:true},...prev].slice(0,30))
   imageTimer.current=setTimeout(()=>{
     imageTimer.current=undefined
     setImages(prev=>prev.map(i=>i.id===image.id?{...i,pending:false}:i))
   },900)
 }
 const workbook=useRef<WorkbookSnapshot|undefined>(undefined)
 // Saved entries are only reused if they still pass validation, so a bad save can't break the workbook.
 const usable=(v:unknown):v is Value[][]=>{if(!isGrid<Value[][]>(v))return false;try{validated(workspace,v);return true}catch{return false}}
 const [entries,setEntries]=useState<Value[][]>(()=>loadLocal('workbook',workspace,usable,()=>fixture(workspace)))
 // Table rows the person is still working on (half-filled or not yet valid) survive leaving the page and reloading.
 const [bookDraft,setBookDraft]=useState<EntryDraft|null>(()=>loadLocal('workbook-draft',workspace,(v):v is EntryDraft|null=>v===null||(typeof v==='object'&&['sheet','table'].includes((v as EntryDraft).view)&&isGrid<Value[][]>((v as EntryDraft).rows)),()=>null))
 useEffect(()=>{saveLocal('workbook-draft',workspace,bookDraft)},[workspace,bookDraft])
 const [bookKey,setBookKey]=useState(0)
 const resetBook=()=>{workbook.current=undefined;setBookDraft(null);setEntries(fixture(workspace));setBookKey(k=>k+1)}
 useEffect(()=>{saveLocal('workbook',workspace,entries)},[workspace,entries])
 useEffect(()=>{if(workspace==='moed')saveLocal('education',workspace,education)},[workspace,education])
 const [educationDraft,setEducationDraft]=useState<Cell[][]|null>(()=>workspace==='moed'?loadLocal('education-draft',workspace,(v):v is Cell[][]|null=>v===null||isGrid<Cell[][]>(v),()=>null):null)
 useEffect(()=>{if(workspace==='moed')saveLocal('education-draft',workspace,educationDraft)},[workspace,educationDraft])
 const current=threads.find(t=>t.id===selected)??threads[0]
 const latest=useRef({entries,memory:[] as MemoryRecord[],education:[] as EducationRow[]})
 latest.current={entries,memory,education}
 const assistant=useMemo(()=>createAssistant({model,
  data:()=>ministryData(workspace,latest.current.entries,latest.current.education),
  guidance:a=>asGuidance(latest.current.memory.filter(r=>r.scope===a&&r.state==='active'))}),[model,workspace])
 const update=(id:string,fn:(t:Thread)=>Thread)=>setThreads(ts=>ts.map(t=>t.id===id?fn(t):t))
 const finish=(threadId:string,id:string,result:Partial<Turn>)=>update(threadId,t=>({...t,turns:t.turns.map(u=>u.id===id?{...u,...result}:u)}))
 const selectChat=(id:string)=>{setSelected(id);setView('chat');setMobileOpen(false)}
 const addChat=()=>{
   if(!current.turns.length){selectChat(current.id);return}
   const t=makeThread(workspace,current.area)
   setThreads(ts=>[t,...ts]);selectChat(t.id)
 }
 /** Open a fresh chat in the right area with a question about the page the user was on. */
 const askInChat=(area:Area,prompt:string)=>{
   const blank=!current.turns.length?current:null
   const t=blank?{...blank,area}:makeThread(workspace,area)
   setThreads(ts=>blank?ts.map(x=>x.id===blank.id?t:x):[t,...ts])
   setStarter({id:t.id,prompt})
   selectChat(t.id)
 }
 const warm=(v:View)=>{if(v in loaders)void loaders[v as keyof typeof loaders]().catch(()=>{})}
 const changeView=(v:View)=>{warm(v);setView(v);setMobileOpen(false)}
 const openSettings=(section:SettingsSection)=>{
   const active=document.activeElement
   settingsTrigger.current=mobileOpen?document.querySelector<HTMLButtonElement>('.mobile-toggle'):active instanceof HTMLElement?active:null
   setMobileOpen(false)
   setSettings(section)
 }
 const approved=eligible(memory,current.area)
 const threadAction=(id:string,action:ThreadAction)=>{
  if(action.type==='delete')stopReplies(threads.find(t=>t.id===id)?.turns.map(t=>t.id)??[])
  if(action.type==='delete'&&id===current.id){
   // Deleting the open chat starts a fresh one rather than opening an older chat.
   const fresh=makeThread(workspace,current.area)
   setThreads(ts=>[fresh,...applyThreadAction(ts,id,action).filter(t=>t.turns.length)])
   selectChat(fresh.id);return
  }
  setThreads(ts=>{const next=applyThreadAction(ts,id,action);return next.length?next:[makeThread(workspace)]})
 }
 const projectAction=(id:string,action:ProjectAction)=>{
  setProjects(ps=>{
   const next=action.type==='delete'?ps.filter(p=>p.id!==id):ps.map(p=>p.id===id?{...p,name:action.name.trim().slice(0,60)||p.name}:p)
   saveProjects(workspace,next);return next
  })
  if(action.type==='delete')setThreads(ts=>ts.map(t=>t.projectId===id?{...t,projectId:undefined}:t))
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
 const toolTitle=(v:View)=>toolLabels[workspace].find(([key])=>key===v)?.[1]??''
 const backToChat=()=>selectChat(current.id)
 const page=(controls:ReactNode)=>{
  const header=(title:string,divider=true)=>(actions?:ReactNode)=><PageHeader controls={controls} title={title} actions={actions} divider={divider}/>
  if(view==='chat')return <ChatPage key={current.id} thread={current} setArea={area} header={title=><PageHeader controls={controls} title={title} actions={current.archived?<><Badge>Archived</Badge><Button variant="ghost" aria-label="Restore chat" onClick={()=>threadAction(current.id,{type:'restore'})}><ArchiveRestore size={15} aria-hidden/><span className="hide-sm">Restore</span></Button></>:undefined}/>}
   guidance={approved.map(r=>r.kind+': '+r.title+'\n'+r.body).join('\n\n')} memoryTitles={approved.map(r=>r.title)}
   provider={assistant} live={model.live} modelLabel={model.label} timeoutMs={model.live?60000:8000} onFeedback={feedback} memorySaved={saved}
   initialPrompt={starter?.id===current.id?starter.prompt:''}
   onMemory={()=>openSettings('memory')} onImages={()=>changeView('images')} onTurn={u=>{setStarter(null);update(current.id,t=>({...t,archived:false,turns:[...t.turns,u]}))}} onFinish={(id,value)=>finish(current.id,id,value)}/>
  const body=view==='images'?<Images workspace={workspace} images={images} onAdd={startImage} onDelete={id=>setImages(list=>list.filter(i=>i.id!==id))} historySaved={imageHistorySaved} header={header(images.length?'Images':'',false)()}/>:
   view==='tracking'?<Book key={bookKey} onReset={resetBook} workspace={workspace} entryRows={entries} onApply={setEntries} draft={bookDraft} onDraft={setBookDraft} snapshot={workbook} header={header(toolTitle('tracking'))} onAsk={p=>askInChat(workspace==='moed'?'exam':'lesson',p)}/>:
   view==='feedback'&&workspace==='moev'?<Feedback model={model} guidance={asGuidance(memory.filter(r=>r.scope==='lesson'&&r.state==='active'))} header={header(toolTitle('feedback'))} review={review} onReview={setReview} onAsk={p=>askInChat('lesson',p)}/>:
   view==='education'&&workspace==='moed'?<Education rows={education} setRows={setEducation} draft={educationDraft} onDraft={setEducationDraft} onAsk={p=>askInChat('education',p)} header={header(toolTitle('education'))}/>:null
  const chrome=view==='images'?header(images.length?'Images':'',false)():header(toolTitle(view))()
  return <ToolBoundary key={view} onReset={backToChat} header={chrome}><Suspense fallback={<>{chrome}<Loading label="Opening…"/></>}>{body}</Suspense></ToolBoundary>
 }
 return <><AppShell nav={{workspace,view,threads:threads.filter(t=>t.turns.length),activeId:current.id,newChat:addChat,changeView,selectChat,warm,profile,historySaved,settingsOpen:settings!==null,openSettings:()=>openSettings('account'),projects,onThread:threadAction,addProject,onProject:projectAction}}
  open={desktopOpen} changeOpen={()=>setDesktopOpen(v=>!v)} mobileOpen={mobileOpen} changeMobile={setMobileOpen}>
  {page}
 </AppShell>
 <SettingsDialog app={workspace} section={settings} profile={profile} model={model} onSection={setSettings} onClose={()=>setSettings(null)} trigger={settingsTrigger} dirty={memoryDirty}>
  <ToolBoundary><Suspense fallback={<Loading label="Opening memory…"/>}>
   <Memory workspace={workspace} records={memory} onChange={persist} saved={saved} fromArea={current.area} onDirty={setMemoryDirty}/>
  </Suspense></ToolBoundary>
 </SettingsDialog></>
}
