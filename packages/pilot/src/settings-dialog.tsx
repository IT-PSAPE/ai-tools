import {useState,type ReactNode,type RefObject} from 'react'
import {Brain,ConfirmDialog,Dialog,Settings2,X} from '@psape/ui'
import type {ModelProvider} from '@psape/ai'
import type {ShellProfile} from './navigation'

export type SettingsSection='account'|'memory'

/** Settings is the one place that describes the setup: profile, model, data and storage. */
export function SettingsDialog({app,section,profile,model,onSection,onClose,trigger,children,dirty=false}:{
 app:string;section:SettingsSection|null;profile?:ShellProfile;model?:ModelProvider;onSection:(section:SettingsSection)=>void;
 onClose:()=>void;trigger:RefObject<HTMLElement|null>;children:ReactNode;dirty?:boolean;
}){
 const [leaving,setLeaving]=useState<null|(()=>void)>(null)
 // Choosing Memory again goes back to its list, so it starts afresh.
 const [memoryKey,setMemoryKey]=useState(0)
 const guard=(go:()=>void)=>dirty?setLeaving(()=>go):go()
 return <Dialog.Root open={section!==null} onOpenChange={open=>{if(!open)guard(onClose)}}>
  <Dialog.Portal>
   <Dialog.Backdrop className="ui-backdrop"/>
   <Dialog.Popup className="settings" data-app={app} finalFocus={trigger}>
    <Dialog.Close className="ui-icon-btn settings-close" aria-label="Close settings"><X size={18} aria-hidden/></Dialog.Close>
    <nav aria-label="Settings sections" className="settings-nav">
     <Dialog.Title className="settings-title">Settings</Dialog.Title>
     <button aria-current={section==='account'?'page':undefined} onClick={()=>section!=='account'&&guard(()=>onSection('account'))}><Settings2 size={17} aria-hidden/>General</button>
     <button aria-current={section==='memory'?'page':undefined} onClick={()=>section==='memory'?guard(()=>setMemoryKey(k=>k+1)):onSection('memory')}><Brain size={17} aria-hidden/>Memory</button>
    </nav>
    <div className="settings-content">
       {section==='memory'?<div key={memoryKey} className="settings-memory">{children}</div>:<section className="settings-general">
      <h2>General</h2>
      <dl className="settings-list">
       <div><dt>Profile</dt><dd>{profile?.name??'Guest (not signed in)'}</dd></div>
       <div><dt>AI model</dt><dd>{model?.live?model.label:'Not connected. Chat answers from your figures with built-in tools.'}</dd></div>
       <div><dt>Image model</dt><dd>Not connected. Images shows sample artwork.</dd></div>
       <div><dt>Data</dt><dd>Synthetic pilot figures. No real member data.</dd></div>
       <div><dt>Storage</dt><dd>Chats, images, memory, workbook entries, BB reviews and education rows are saved in this browser only.</dd></div>
      </dl>
     </section>}
    </div>
    <ConfirmDialog open={leaving!==null} danger title="Discard your changes?" confirm="Discard changes" text="Your edits to this memory haven’t been saved."
     onConfirm={()=>{const go=leaving;setLeaving(null);go?.()}} onClose={()=>setLeaving(null)}/>
   </Dialog.Popup>
  </Dialog.Portal>
 </Dialog.Root>
}
