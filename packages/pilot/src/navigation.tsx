import type {ReactNode} from 'react'
import {ImageIcon,BookOpen,ChartNoAxesCombined,ClipboardCheck,Dialog,MessageSquare,PanelLeftClose,PanelLeftOpen,SquarePen,Settings2,X} from '@psape/ui'
import type {Workspace} from '@psape/domain'
import {titleOf,type Thread} from './chat/conversations'
export type View='chat'|'tracking'|'feedback'|'education'|'memory'|'images'
export const names={moev:'MoEV',moed:'MOED'}
export function SectionIcon({view}:{view:View}){
 const Icon={chat:MessageSquare,tracking:ChartNoAxesCombined,feedback:ClipboardCheck,education:BookOpen,memory:Settings2,images:ImageIcon}[view]
 return <Icon size={17} aria-hidden/>
}
type NavigationProps={workspace:Workspace;view:View;threads:Thread[];activeId:string;newChat:()=>void;changeView:(view:View)=>void;selectChat:(id:string)=>void;warm:(view:View)=>void}
function SidebarContent(p:NavigationProps) {
 const tools: [View,string][]=p.workspace==='moev'?[['tracking','Progression workbook'],['feedback','BB feedback']]:[['tracking','Exam workbook'],['education','Education']]
 return <div className="sidebar-content">
   <nav aria-label="Main navigation">
    <button className="side-link new-chat" aria-current={p.view==='chat'?'page':undefined} onClick={p.newChat}><SquarePen size={17} aria-hidden/>New chat</button>
    {([['images','Images'],...tools] as [View,string][]).map(([view,label])=><button key={view} className="side-link" aria-current={p.view===view?'page':undefined} onPointerEnter={()=>p.warm(view)} onFocus={()=>p.warm(view)} onClick={()=>p.changeView(view)}><SectionIcon view={view}/>{label}</button>)}
   </nav>
   <nav aria-label="Your chats" className="side-section"><h2>Your chats</h2>
    {p.threads.length?p.threads.map(t=><button key={t.id} className="side-link thread-link" title={titleOf(t)} aria-current={p.view==='chat'&&p.activeId===t.id?'page':undefined} onClick={()=>p.selectChat(t.id)}><span>{titleOf(t)}</span></button>):<p className="side-empty">New conversations appear here.</p>}
   </nav>
   <div className="side-footer"><button className="side-link" aria-current={p.view==='memory'?'page':undefined} onClick={()=>p.changeView('memory')}><Settings2 size={17} aria-hidden/>Memory</button></div>
 </div>
}
export function AppShell({nav,children,open,changeOpen,mobileOpen,changeMobile}:{nav:NavigationProps;children:ReactNode;open:boolean;changeOpen:()=>void;mobileOpen:boolean;changeMobile:(open:boolean)=>void}){
 return <div className="app-shell">
   <aside className="desktop-sidebar" data-open={open} aria-label="Sidebar">
    {open&&<><div className="side-top"><strong>{names[nav.workspace]} AI Tools</strong><button className="icon-button" onClick={changeOpen} aria-label="Close sidebar"><PanelLeftClose aria-hidden size={19}/></button></div><SidebarContent {...nav}/></>}
   </aside>
   <div className="main-shell">
    <header className="topbar">
     <div className="flex items-center gap-2">
      {!open&&<button className="icon-button desktop-toggle" onClick={changeOpen} aria-label="Open sidebar"><PanelLeftOpen aria-hidden size={19}/></button>}
      <Dialog.Root open={mobileOpen} onOpenChange={changeMobile}>
       <Dialog.Trigger className="icon-button mobile-toggle" aria-label="Open navigation"><PanelLeftOpen aria-hidden size={20}/></Dialog.Trigger>
       <Dialog.Portal><Dialog.Backdrop className="overlay"/><Dialog.Popup className="mobile-sidebar">
        <div className="side-top"><Dialog.Title>{names[nav.workspace]} AI Tools</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close navigation"><X size={20}/></Dialog.Close></div>
        <SidebarContent {...nav}/>
       </Dialog.Popup></Dialog.Portal>
      </Dialog.Root>
      <strong>{names[nav.workspace]}</strong>
     </div>
     <div className="flex items-center gap-2"><button className={open?'icon-button new-chat-when-compact':'icon-button'} aria-label="Start new chat" onClick={nav.newChat}><SquarePen size={19} aria-hidden/></button></div>
    </header>
    <main className="main-content">{children}</main>
   </div>
  </div>
}
