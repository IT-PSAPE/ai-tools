import {useState,type ReactNode} from 'react'
import {ImageIcon,BookOpen,ChartNoAxesCombined,ClipboardCheck,Dialog,Ellipsis,FolderPlus,Menu,MessageSquare,PanelLeftClose,PanelLeftOpen,Pin,SquarePen,Settings2,UserRound,X} from '@psape/ui'
import type {Workspace} from '@psape/domain'
import {sidebarGroups,titleOf,type Project,type Thread,type ThreadAction} from './chat/conversations'
export type View='chat'|'tracking'|'feedback'|'education'|'images'
export const names={moev:'MoEV',moed:'MOED'}
export function SectionIcon({view}:{view:View}){
 const Icon={chat:MessageSquare,tracking:ChartNoAxesCombined,feedback:ClipboardCheck,education:BookOpen,images:ImageIcon}[view]
 return <Icon size={17} aria-hidden/>
}
export type ShellProfile={name:string;avatarUrl?:string}
type NavigationProps={workspace:Workspace;view:View;threads:Thread[];activeId:string;newChat:()=>void;changeView:(view:View)=>void;selectChat:(id:string)=>void;warm:(view:View)=>void;profile?:ShellProfile;settingsOpen:boolean;openSettings:()=>void;historySaved:boolean;projects:Project[];onThread:(id:string,action:ThreadAction)=>void;addProject:(name:string)=>string}
function SidebarContent(p:NavigationProps) {
 const tools: [View,string][]=p.workspace==='moev'?[['tracking','Progression workbook'],['feedback','BB feedback']]:[['tracking','Exam workbook'],['education','Education']]
 return <div className="sidebar-content">
   <nav aria-label="Main navigation">
    <button className="side-link new-chat" aria-current={p.view==='chat'&&!p.threads.some(t=>t.id===p.activeId)?'page':undefined} onClick={p.newChat}><SquarePen size={17} aria-hidden/>New chat</button>
    {([['images','Images'],...tools] as [View,string][]).map(([view,label])=><button key={view} className="side-link" aria-current={p.view===view?'page':undefined} onPointerEnter={()=>p.warm(view)} onFocus={()=>p.warm(view)} onClick={()=>p.changeView(view)}><SectionIcon view={view}/>{label}</button>)}
   </nav>
   <ChatList {...p}/>
   <div className="side-footer">
    <div className="profile-summary">
     <span className="profile-avatar" aria-hidden>{p.profile?.avatarUrl?<img src={p.profile.avatarUrl} alt=""/>:p.profile?p.profile.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase():<UserRound size={16}/>}</span>
     <span className="profile-name">{p.profile?.name??'Local preview'}</span>
    </div>
    <button className="icon-button profile-settings" title="Settings" aria-label="Settings" aria-haspopup="dialog" aria-expanded={p.settingsOpen} onClick={p.openSettings}><Settings2 size={17} aria-hidden/></button>
   </div>
 </div>
}
export function AppShell({nav,children,open,changeOpen,mobileOpen,changeMobile}:{nav:NavigationProps;children:(navigationControls:ReactNode)=>ReactNode;open:boolean;changeOpen:()=>void;mobileOpen:boolean;changeMobile:(open:boolean)=>void}){
 const navigationControls=<>
  {!open&&<button className="icon-button desktop-toggle" onClick={changeOpen} aria-label="Open sidebar"><PanelLeftOpen aria-hidden size={19}/></button>}
  <Dialog.Root open={mobileOpen} onOpenChange={changeMobile}>
   <Dialog.Trigger className="icon-button mobile-toggle" aria-label="Open navigation"><PanelLeftOpen aria-hidden size={20}/></Dialog.Trigger>
   <Dialog.Portal><Dialog.Backdrop className="overlay"/><Dialog.Popup className="mobile-sidebar">
    <div className="side-top"><Dialog.Title>{names[nav.workspace]} AI Tools</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close navigation"><X size={20} aria-hidden/></Dialog.Close></div>
    <SidebarContent {...nav}/>
   </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
 </>
 return <div className="app-shell">
   <aside className="desktop-sidebar" data-open={open} aria-label="Sidebar">
    {open&&<><div className="side-top"><strong>{names[nav.workspace]} AI Tools</strong><button className="icon-button" onClick={changeOpen} aria-label="Close sidebar"><PanelLeftClose aria-hidden size={19}/></button></div><SidebarContent {...nav}/></>}
   </aside>
   <div className="main-shell">
    {nav.view!=='tracking'&&<header className="topbar">
     <div className="flex items-center gap-2">
      {navigationControls}
      <strong>{nav.view==='images'?'Images':names[nav.workspace]}</strong>
     </div>
     <div className="flex items-center gap-2"><button className={open?'icon-button new-chat-when-compact':'icon-button'} aria-label="Start new chat" onClick={nav.newChat}><SquarePen size={19} aria-hidden/></button></div>
    </header>}
    <main className="main-content">{children(navigationControls)}</main>
   </div>
  </div>
}

function ChatRow({thread,p,renaming,setRenaming}:{thread:Thread;p:NavigationProps;renaming:boolean;setRenaming:(id:string)=>void}){
 const title=titleOf(thread)
 const [moving,setMoving]=useState(false)
 if(renaming)return <form className="side-rename" onSubmit={e=>{e.preventDefault();const v=new FormData(e.currentTarget).get('title');p.onThread(thread.id,{type:'rename',title:String(v??'')});setRenaming('')}}>
  <input name="title" aria-label="Chat name" defaultValue={title} maxLength={80} autoFocus onBlur={e=>e.currentTarget.form?.requestSubmit()} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setRenaming('')}}}/>
 </form>
 const act=(action:ThreadAction)=>p.onThread(thread.id,action)
 return <div className="thread-row">
  <button className="side-link thread-link" title={title} aria-current={p.view==='chat'&&p.activeId===thread.id?'page':undefined} onClick={()=>p.selectChat(thread.id)}>{thread.pinned&&<Pin size={13} aria-hidden className="thread-pin"/>}<span>{title}</span></button>
  <Menu.Root onOpenChange={open=>{if(!open)setMoving(false)}}>
   <Menu.Trigger className="icon-button thread-more" aria-label={'More options for '+title}><Ellipsis size={16} aria-hidden/></Menu.Trigger>
   <Menu.Portal><Menu.Positioner sideOffset={4} align="start"><Menu.Popup className="workspace-menu">
    {moving?<>
     {p.projects.map(pr=><Menu.Item key={pr.id} className="menu-item" disabled={thread.projectId===pr.id} onClick={()=>act({type:'move',projectId:pr.id})}>{pr.name}</Menu.Item>)}
     {thread.projectId&&<Menu.Item className="menu-item" onClick={()=>act({type:'move'})}>Remove from project</Menu.Item>}
     <Menu.Item className="menu-item" onClick={()=>{const name=window.prompt('Project name');if(name?.trim())act({type:'move',projectId:p.addProject(name)})}}>New project…</Menu.Item>
    </>:<>
     <Menu.Item className="menu-item" onClick={()=>setRenaming(thread.id)}>Rename</Menu.Item>
     {!thread.archived&&<Menu.Item className="menu-item" onClick={()=>act({type:thread.pinned?'unpin':'pin'})}>{thread.pinned?'Unpin':'Pin'}</Menu.Item>}
     {!thread.archived&&<Menu.Item className="menu-item" closeOnClick={false} onClick={()=>setMoving(true)}>Move to project</Menu.Item>}
     <Menu.Item className="menu-item" onClick={()=>act({type:thread.archived?'restore':'archive'})}>{thread.archived?'Restore':'Archive'}</Menu.Item>
     <Menu.Item className="menu-item menu-danger" onClick={()=>{if(window.confirm('Delete “'+title+'”? This can’t be undone.'))act({type:'delete'})}}>Delete</Menu.Item>
    </>}
   </Menu.Popup></Menu.Positioner></Menu.Portal>
  </Menu.Root>
 </div>
}
function ChatList(p:NavigationProps){
 const [renaming,setRenaming]=useState('')
 const [showArchived,setShowArchived]=useState(false)
 const [naming,setNaming]=useState(false)
 const g=sidebarGroups(p.threads,p.projects)
 const rows=(list:Thread[])=>list.map(t=><ChatRow key={t.id} thread={t} p={p} renaming={renaming===t.id} setRenaming={setRenaming}/>)
 return <>
  {g.pinned.length>0&&<nav aria-label="Pinned chats" className="side-section"><h2>Pinned</h2>{rows(g.pinned)}</nav>}
  <nav aria-label="Projects" className="side-section">
   <div className="side-heading"><h2>Projects</h2><button className="icon-button" aria-label="New project" title="New project" onClick={()=>setNaming(true)}><FolderPlus size={15} aria-hidden/></button></div>
   {naming&&<form className="side-rename" onSubmit={e=>{e.preventDefault();const v=String(new FormData(e.currentTarget).get('name')??'');if(v.trim())p.addProject(v);setNaming(false)}}>
    <input name="name" aria-label="Project name" placeholder="Project name" maxLength={60} autoFocus onBlur={e=>e.currentTarget.form?.requestSubmit()} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setNaming(false)}}}/>
   </form>}
   {g.projects.map(({project,threads})=><details key={project.id} className="side-project" open>
    <summary>{project.name}<small>{threads.length}</small></summary>
    {threads.length?rows(threads):<p className="side-empty">Use a chat’s menu to move it here.</p>}
   </details>)}
   {!g.projects.length&&!naming&&<p className="side-empty">Group related chats in a project.</p>}
  </nav>
  <nav aria-label="Your chats" className="side-section"><h2>Your chats</h2>
   {g.recent.length?rows(g.recent):<p className="side-empty">Chats appear after you send a message.</p>}
   {!p.historySaved&&<p className="side-empty" role="alert">History couldn’t be saved on this browser.</p>}
   {g.archived.length>0&&<button className="text-action side-archive-toggle" aria-expanded={showArchived} onClick={()=>setShowArchived(v=>!v)}>{showArchived?'Hide archived':'Archived ('+g.archived.length+')'}</button>}
   {showArchived&&rows(g.archived)}
  </nav>
 </>
}
