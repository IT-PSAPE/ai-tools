import React,{Component,lazy,Suspense,useState,type ReactNode} from 'react'
import {createRoot} from 'react-dom/client'
import {examRows,progressRows,demoExam,demoProgress,type ExamRow,type ProgressRow,type Workspace} from '@psape/domain'
import type {Area} from '@psape/ai'
import {AppShell,names,type View} from './navigation'
import {ChatPage} from './chat/chat-page'
import {defaultArea,makeThread,type Thread,type Turn} from './chat/conversations'
import './styles.css'

let evLoad:ReturnType<typeof loadEV>|undefined
let edLoad:ReturnType<typeof loadED>|undefined
function loadEV(){return import('./workspaces/moev')}
function loadED(){return import('./workspaces/moed')}
const ev=()=>evLoad??=loadEV()
const ed=()=>edLoad??=loadED()
const Progress=lazy(()=>ev().then(m=>({default:m.ProgressTracker})))
const Feedback=lazy(()=>ev().then(m=>({default:m.LessonFeedback})))
const Exams=lazy(()=>ed().then(m=>({default:m.ExamTracker})))
const Education=lazy(()=>ed().then(m=>({default:m.Education})))
function fixture(csv:string){
 const [header,...rows]=csv.split('\n').map(r=>r.split(','))
 return rows.map(cols=>Object.fromEntries(header.map((value,i)=>[value,cols[i]])))
}
type AreaKey=`${Workspace}:${Area}`
class ToolBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?<div className="panel" role="alert">This tool couldn’t open. Switch tools and try again. If it still fails, reload the preview.</div>:this.props.children}
}

export function App(){
 const [workspace,setWorkspace]=useState<Workspace>('moev')
 const [view,setView]=useState<View>('chat')
 const [desktopOpen,setDesktopOpen]=useState(true)
 const [mobileOpen,setMobileOpen]=useState(false)
 const [threads,setThreads]=useState<Thread[]>(()=>[makeThread('moev'),makeThread('moed')])
 const [selected,setSelected]=useState<Partial<Record<Workspace,string>>>({})
 const [guidance,setGuidance]=useState<Partial<Record<AreaKey,string>>>({})
 const [progress,setProgress]=useState<ProgressRow[]>(()=>progressRows(fixture(demoProgress)))
 const [exam,setExam]=useState<ExamRow[]>(()=>examRows(fixture(demoExam)))
 const current=threads.find(t=>t.workspace===workspace&&t.id===selected[workspace])??threads.find(t=>t.workspace===workspace)!
 const update=(id:string,fn:(t:Thread)=>Thread)=>setThreads(ts=>ts.map(t=>t.id===id?fn(t):t))
 const finish=(threadId:string,id:string,result:Pick<Turn,'response'|'failed'>)=>update(threadId,t=>({...t,turns:t.turns.map(u=>u.id===id?{...u,...result}:u)}))
 const chooseWorkspace=(id:Workspace)=>{setWorkspace(id);setView('chat');setMobileOpen(false)}
 const selectChat=(id:string)=>{setSelected(s=>({...s,[workspace]:id}));setView('chat');setMobileOpen(false)}
 const addChat=()=>{
   if(!current.turns.length){selectChat(current.id);return}
   const t=makeThread(workspace,current.area)
   setThreads(ts=>[t,...ts]);selectChat(t.id)
 }
 const warm=(v:View)=>{if(v!=='chat')void (workspace==='moev'?ev():ed()).catch(()=>{})}
 const changeView=(v:View)=>{warm(v);setView(v);setMobileOpen(false)}
 const key:AreaKey=`${workspace}:${current.area}`
 const area=(value:Area)=>update(current.id,t=>({...t,area:value}))
 const title=view==='tracking'?(workspace==='moev'?'Progression':'Exams'):view==='feedback'?'BB feedback':'Education'
 return <AppShell nav={{workspace,view,threads:threads.filter(t=>t.workspace===workspace&&t.turns.length),activeId:current.id,newChat:addChat,changeView,selectChat,chooseWorkspace,warm}}
 open={desktopOpen} changeOpen={()=>setDesktopOpen(v=>!v)} mobileOpen={mobileOpen} changeMobile={setMobileOpen}>
   {view==='chat'?<ChatPage key={current.id} thread={current} setArea={area} guidance={guidance[key]??''} setGuidance={v=>setGuidance(g=>({...g,[key]:v}))}
    onTurn={u=>update(current.id,t=>({...t,turns:[...t.turns,u]}))} onFinish={(id,updateValue)=>finish(current.id,id,updateValue)}/>:
    <div className="tool-view stack"><div><p className="eyebrow">{names[workspace]} workspace</p><h1>{title}</h1></div>
     <ToolBoundary key={workspace+view}><Suspense fallback={<div className="panel" role="status">Opening {title.toLowerCase()}…</div>}>
       {view==='tracking'?(workspace==='moev'?<Progress rows={progress} setRows={setProgress}/>:<Exams rows={exam} setRows={setExam}/>):view==='feedback'?<Feedback/>:<Education/>}
     </Suspense></ToolBoundary>
    </div>}
 </AppShell>
}
if(import.meta.env.MODE!=='test')createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
