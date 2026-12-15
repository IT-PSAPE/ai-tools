import type {ReactNode} from 'react'
import {ImageIcon,BookOpen,ChartNoAxesCombined,ClipboardCheck,Dialog,MessageSquare,PanelLeftClose,PanelLeftOpen,SquarePen,Settings2,UserRound,X} from '@psape/ui'
import type {Workspace} from '@psape/domain'
import {titleOf,type Thread} from './chat/conversations'
export type View='chat'|'tracking'|'feedback'|'education'|'images'
export const names={moev:'MoEV',moed:'MOED'}
export function SectionIcon({view}:{view:View}){
 const Icon={chat:MessageSquare,tracking:ChartNoAxesCombined,feedback:ClipboardCheck,education:BookOpen,images:ImageIcon}[view]
 return <Icon size={17} aria-hidden/>
}
export type ShellProfile={name:string;avatarUrl?:string}
type NavigationProps={workspace:Workspace;view:View;threads:Thread[];activeId:string;newChat:()=>void;changeView:(view:View)=>void;selectChat:(id:string)=>void;warm:(view:View)=>void;profile?:ShellProfile;settingsOpen:boolean;openSettings:()=>void;historySaved:boolean}
function SidebarContent(p:NavigationProps) {
 const tools: [View,string][]=p.workspace==='moev'?[['tracking','Progression workbook'],['feedback','BB feedback']]:[['tracking','Exam workbook'],['education','Education']]
 return <div className="sidebar-content">
   <nav aria-label="Main navigation">
    <button className="side-link new-chat" aria-current={p.view==='chat'&&!p.threads.some(t=>t.id===p.activeId)?'page':undefined} onClick={p.newChat}><SquarePen size={17} aria-hidden/>New chat</button>
    {([['images','Images'],...tools] as [View,string][]).map(([view,label])=><button key={view} className="side-link" aria-current={p.view===view?'page':undefined} onPointerEnter={()=>p.warm(view)} onFocus={()=>p.warm(view)} onClick={()=>p.changeView(view)}><SectionIcon view={view}/>{label}</button>)}
   </nav>
   <nav aria-label="Your chats" className="side-section"><h2>Your chats</h2>
    {p.threads.length?p.threads.map(t=><button key={t.id} className="side-link thread-link" title={titleOf(t)} aria-current={p.view==='chat'&&p.activeId===t.id?'page':undefined} onClick={()=>p.selectChat(t.id)}><span>{titleOf(t)}</span></button>):<p className="side-empty">Chats appear after you send a message.</p>}
    {!p.historySaved&&<p className="side-empty" role="alert">History couldn’t be saved on this browser.</p>}
   </nav>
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
