import {useState,type ReactNode} from 'react'
import {Archive,ArchiveRestore,BookOpen,ChartNoAxesCombined,ClipboardCheck,ConfirmDialog,Dialog,Ellipsis,Folder,FolderOpen,FolderPlus,GraduationCap,IconButton,ImageIcon,Leaf,Menu,MenuItem,MenuPopup,
  PanelLeftClose,PanelLeftOpen,PencilLine,Pin,PinOff,PromptDialog,Settings2,SquarePen,Trash2,UserRound,X} from '@psape/ui'
import type {Workspace} from '@psape/domain'
import {sidebarGroups,titleOf,type Project,type Thread,type ThreadAction} from './chat/conversations'

export type View='chat'|'tracking'|'feedback'|'education'|'images'
export const names={moev:'MoEV',moed:'MOED'}
export const toolLabels:Record<Workspace,[View,string][]>={
 moev:[['tracking','Progression workbook'],['feedback','BB feedback']],
 moed:[['tracking','Exam workbook'],['education','Education']],
}
export function SectionIcon({view,size=18}:{view:View;size?:number}){
 const Icon={chat:SquarePen,tracking:ChartNoAxesCombined,feedback:ClipboardCheck,education:BookOpen,images:ImageIcon}[view]
 return <Icon size={size} aria-hidden/>
}
/** The app mark: a leaf for MoEV, a graduation cap for MOED, each with its highlight colour. */
export function BrandMark({workspace,size=30}:{workspace:Workspace;size?:number}){
 const Icon=workspace==='moev'?Leaf:GraduationCap
 return <span className="brand-mark" style={{width:size,height:size}} aria-hidden><Icon size={Math.round(size*.56)} strokeWidth={2.1}/><i/></span>
}
export type ShellProfile={name:string;avatarUrl?:string}
type NavigationProps={workspace:Workspace;view:View;threads:Thread[];activeId:string;newChat:()=>void;changeView:(view:View)=>void;selectChat:(id:string)=>void;warm:(view:View)=>void;profile?:ShellProfile;settingsOpen:boolean;openSettings:()=>void;historySaved:boolean;projects:Project[];onThread:(id:string,action:ThreadAction)=>void;addProject:(name:string)=>string;onProject:(id:string,action:ProjectAction)=>void}
export type ProjectAction={type:'rename';name:string}|{type:'delete'}

/** Shared header for every page: navigation controls, the page title, then page actions. */
export function PageHeader({controls,title,actions,divider}:{controls:ReactNode;title:ReactNode;actions?:ReactNode;divider?:boolean}){
 return <header className="page-header" data-divider={divider||undefined}>
  {controls}
  {title?<h1 className="page-title">{title}</h1>:<span className="page-title" aria-hidden/>}
  {actions&&<div className="page-actions">{actions}</div>}
 </header>
}

function SidebarContent(p:NavigationProps&{onCollapse?:()=>void;closeButton?:ReactNode}) {
 const isNewChat=p.view==='chat'&&!p.threads.some(t=>t.id===p.activeId)
 return <div className="sidebar">
  <div className="sidebar-top">
   <div className="brand"><BrandMark workspace={p.workspace}/><span className="brand-name">{names[p.workspace]}<small>AI tools</small></span></div>
   {p.onCollapse&&<IconButton label="Close sidebar" onClick={p.onCollapse}><PanelLeftClose size={18} aria-hidden/></IconButton>}
   {p.closeButton}
  </div>
  <nav aria-label="Main navigation" className="nav-main">
   <button className="nav-item nav-new" aria-current={isNewChat?'page':undefined} onClick={p.newChat}><SquarePen size={18} aria-hidden/>New chat</button>
   {([['images','Images'],...toolLabels[p.workspace]] as [View,string][]).map(([view,label])=>
    <button key={view} className="nav-item" aria-current={p.view===view?'page':undefined} onPointerEnter={()=>p.warm(view)} onFocus={()=>p.warm(view)} onClick={()=>p.changeView(view)}><SectionIcon view={view}/>{label}</button>)}
  </nav>
  <ChatList {...p}/>
  <div className="sidebar-foot">
   <span className="avatar" aria-hidden>{p.profile?.avatarUrl?<img src={p.profile.avatarUrl} alt=""/>:p.profile?p.profile.name.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase():<UserRound size={16}/>}</span>
   <span className="avatar-name">{p.profile?.name??'Guest'}</span>
   <IconButton label="Settings" aria-haspopup="dialog" aria-expanded={p.settingsOpen} onClick={p.openSettings}><Settings2 size={18} aria-hidden/></IconButton>
  </div>
 </div>
}

export function AppShell({nav,children,open,changeOpen,mobileOpen,changeMobile}:{nav:NavigationProps;children:(navigationControls:ReactNode)=>ReactNode;open:boolean;changeOpen:()=>void;mobileOpen:boolean;changeMobile:(open:boolean)=>void}){
 const navigationControls=<>
  {!open&&<IconButton label="Open sidebar" className="desktop-toggle" onClick={changeOpen}><PanelLeftOpen size={18} aria-hidden/></IconButton>}
  <IconButton label="Start new chat" className="new-chat-toggle" data-sidebar={open?'open':'closed'} onClick={nav.newChat}><SquarePen size={18} aria-hidden/></IconButton>
  <Dialog.Root open={mobileOpen} onOpenChange={changeMobile}>
   <Dialog.Trigger className="ui-icon-btn mobile-toggle" aria-label="Open navigation" title="Open navigation"><PanelLeftOpen size={18} aria-hidden/></Dialog.Trigger>
   <Dialog.Portal><Dialog.Backdrop className="ui-backdrop"/><Dialog.Popup className="mobile-drawer" aria-label="Navigation">
    <Dialog.Title className="sr-only">Navigation</Dialog.Title>
    <SidebarContent {...nav} closeButton={<Dialog.Close className="ui-icon-btn" aria-label="Close navigation"><X size={18} aria-hidden/></Dialog.Close>}/>
   </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
 </>
 return <div className="app-shell" data-app={nav.workspace}>
  {open&&<aside className="desktop-sidebar" aria-label="Sidebar"><SidebarContent {...nav} onCollapse={changeOpen}/></aside>}
  <main className="main">{children(navigationControls)}</main>
 </div>
}

type Pending={kind:'rename'|'delete'|'project'|'project-rename'|'project-delete';thread?:Thread;project?:Project}
function ChatRow({thread,p,ask}:{thread:Thread;p:NavigationProps;ask:(value:Pending)=>void}){
 const title=titleOf(thread)
 const act=(action:ThreadAction)=>p.onThread(thread.id,action)
 return <div className="thread-row">
  <button className="nav-item thread-link" title={title} aria-current={p.view==='chat'&&p.activeId===thread.id?'page':undefined} onClick={()=>p.selectChat(thread.id)}>
   {thread.pinned&&<Pin size={13} aria-hidden className="thread-pin"/>}<span>{title}</span>
  </button>
  <Menu.Root>
   <Menu.Trigger className="ui-icon-btn thread-more" data-size="sm" aria-label={'More options for '+title}><Ellipsis size={16} aria-hidden/></Menu.Trigger>
   <MenuPopup>
    <MenuItem onClick={()=>ask({kind:'rename',thread})}><PencilLine size={16} aria-hidden/>Rename</MenuItem>
    {!thread.archived&&<MenuItem onClick={()=>act({type:thread.pinned?'unpin':'pin'})}>{thread.pinned?<PinOff size={16} aria-hidden/>:<Pin size={16} aria-hidden/>}{thread.pinned?'Unpin':'Pin'}</MenuItem>}
    {!thread.archived&&<Menu.SubmenuRoot>
     <Menu.SubmenuTrigger className="ui-menu-item"><Folder size={16} aria-hidden/>Move to project</Menu.SubmenuTrigger>
     <Menu.Portal><Menu.Positioner sideOffset={4} alignOffset={-6} className="ui-positioner"><Menu.Popup className="ui-menu">
      {p.projects.map(pr=><MenuItem key={pr.id} disabled={thread.projectId===pr.id} onClick={()=>act({type:'move',projectId:pr.id})}><Folder size={16} aria-hidden/>{pr.name}</MenuItem>)}
      {thread.projectId&&<MenuItem onClick={()=>act({type:'move'})}><X size={16} aria-hidden/>Remove from project</MenuItem>}
      {(p.projects.length>0||thread.projectId)&&<div className="ui-menu-sep"/>}
      <MenuItem onClick={()=>ask({kind:'project',thread})}><FolderPlus size={16} aria-hidden/>New project…</MenuItem>
     </Menu.Popup></Menu.Positioner></Menu.Portal>
    </Menu.SubmenuRoot>}
    <MenuItem onClick={()=>act({type:thread.archived?'restore':'archive'})}>{thread.archived?<ArchiveRestore size={16} aria-hidden/>:<Archive size={16} aria-hidden/>}{thread.archived?'Restore':'Archive'}</MenuItem>
    <div className="ui-menu-sep"/>
    <MenuItem danger onClick={()=>ask({kind:'delete',thread})}><Trash2 size={16} aria-hidden/>Delete</MenuItem>
   </MenuPopup>
  </Menu.Root>
 </div>
}
function ProjectGroup({project,count,onRename,onDelete,children}:{project:Project;count:number;onRename:()=>void;onDelete:()=>void;children:ReactNode}){
 const [open,setOpen]=useState(true)
 return <div className="nav-project" role="group" aria-label={project.name}>
  <div className="thread-row">
   <button className="nav-item project-toggle" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
    {open?<FolderOpen size={16} aria-hidden/>:<Folder size={16} aria-hidden/>}<span>{project.name}</span><small>{count}</small>
   </button>
   <Menu.Root>
    <Menu.Trigger className="ui-icon-btn thread-more" data-size="sm" aria-label={'More options for project '+project.name}><Ellipsis size={16} aria-hidden/></Menu.Trigger>
    <MenuPopup>
     <MenuItem onClick={onRename}><PencilLine size={16} aria-hidden/>Rename project</MenuItem>
     <div className="ui-menu-sep"/>
     <MenuItem danger onClick={onDelete}><Trash2 size={16} aria-hidden/>Delete project</MenuItem>
    </MenuPopup>
   </Menu.Root>
  </div>
  {open&&<div className="nav-project-items">{children}</div>}
 </div>
}
function ChatList(p:NavigationProps){
 const [pending,setPending]=useState<Pending|null>(null)
 const [showArchived,setShowArchived]=useState(false)
 const g=sidebarGroups(p.threads,p.projects)
 const rows=(list:Thread[])=>list.map(t=><ChatRow key={t.id} thread={t} p={p} ask={setPending}/>)
 const close=()=>setPending(null)
 const target=pending?.thread
 return <div className="nav-lists">
  {g.pinned.length>0&&<nav aria-label="Pinned chats" className="nav-section"><h2>Pinned</h2>{rows(g.pinned)}</nav>}
  <nav aria-label="Projects" className="nav-section">
   <div className="nav-heading"><h2>Projects</h2>{g.projects.length>0&&<IconButton size="sm" label="New project" onClick={()=>setPending({kind:'project'})}><FolderPlus size={15} aria-hidden/></IconButton>}</div>
   {g.projects.map(({project,threads})=><ProjectGroup key={project.id} project={project} count={threads.length} onRename={()=>setPending({kind:'project-rename',project})} onDelete={()=>setPending({kind:'project-delete',project})}>
    {threads.length?rows(threads):<p className="nav-empty">Move a chat here from its menu.</p>}
   </ProjectGroup>)}
   {g.projects.length===0&&<button className="nav-more" onClick={()=>setPending({kind:'project'})}><FolderPlus size={15} aria-hidden/>New project</button>}
  </nav>
  <nav aria-label="Your chats" className="nav-section">
   <h2>Chats</h2>
   {g.recent.length?rows(g.recent):<p className="nav-empty">Your conversations will appear here.</p>}
   {!p.historySaved&&<p className="nav-empty" role="alert">History couldn’t be saved in this browser.</p>}
   {g.archived.length>0&&<button className="nav-more" aria-expanded={showArchived} onClick={()=>setShowArchived(v=>!v)}>{showArchived?'Hide archived':'Archived ('+g.archived.length+')'}</button>}
   {showArchived&&rows(g.archived)}
  </nav>
  <PromptDialog open={pending?.kind==='rename'} title="Rename chat" label="Chat name" confirm="Rename" maxLength={80} initial={target?titleOf(target):''}
   onSubmit={v=>target&&p.onThread(target.id,{type:'rename',title:v})} onClose={close}/>
  <PromptDialog open={pending?.kind==='project'} title="New project" label="Project name" confirm="Create project"
   onSubmit={v=>{const id=p.addProject(v);if(target)p.onThread(target.id,{type:'move',projectId:id})}} onClose={close}/>
  <PromptDialog open={pending?.kind==='project-rename'} title="Rename project" label="Project name" confirm="Rename" initial={pending?.project?.name??''}
   onSubmit={v=>pending?.project&&p.onProject(pending.project.id,{type:'rename',name:v})} onClose={close}/>
  <ConfirmDialog open={pending?.kind==='project-delete'} danger title="Delete project?" confirm="Delete project"
   text={pending?.project?'“'+pending.project.name+'” will be removed. Its chats move back to Chats.':''} onConfirm={()=>pending?.project&&p.onProject(pending.project.id,{type:'delete'})} onClose={close}/>
  <ConfirmDialog open={pending?.kind==='delete'} danger title="Delete chat?" confirm="Delete"
   text={target?'“'+titleOf(target)+'” will be removed from this browser. This can’t be undone.':''} onConfirm={()=>target&&p.onThread(target.id,{type:'delete'})} onClose={close}/>
 </div>
}
