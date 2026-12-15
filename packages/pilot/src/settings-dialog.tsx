import type {ReactNode,RefObject} from 'react'
import {Dialog,Settings2,UserRound,X} from '@psape/ui'
import type {ModelProvider} from '@psape/ai'
import type {ShellProfile} from './navigation'

export type SettingsSection='account'|'memory'

export function SettingsDialog({section,profile,model,onSection,onClose,trigger,children}:{
 section:SettingsSection|null;profile?:ShellProfile;model?:ModelProvider;onSection:(section:SettingsSection)=>void;
 onClose:()=>void;trigger:RefObject<HTMLElement|null>;children:ReactNode;
}){
 return <Dialog.Root open={section!==null} onOpenChange={open=>{if(!open)onClose()}}>
  <Dialog.Portal>
   <Dialog.Backdrop className="overlay settings-backdrop"/>
   <Dialog.Popup className="settings-dialog" finalFocus={trigger}>
    <header className="settings-dialog-head"><Dialog.Title>Settings</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close settings"><X size={19} aria-hidden/></Dialog.Close></header>
    <div className="settings-dialog-body">
     <nav aria-label="Settings sections" className="settings-dialog-nav">
      <button aria-current={section==='account'?'page':undefined} onClick={()=>onSection('account')}><UserRound size={17} aria-hidden/>Account</button>
      <button aria-current={section==='memory'?'page':undefined} onClick={()=>onSection('memory')}><Settings2 size={17} aria-hidden/>Memory</button>
     </nav>
     <div className="settings-dialog-content">
      {section==='memory'?children:<section className="settings-detail">
       <h2>Account</h2>
       <dl>
        <div><dt>Profile</dt><dd>{profile?.name??'Local preview'}</dd></div>
        <div><dt>Sign-in</dt><dd>{profile?'Profile supplied by the app':'Not connected'}</dd></div>
        <div><dt>Chat history</dt><dd>Saved on this browser</dd></div>
        <div><dt>AI model</dt><dd>{model?.live?model.label:'Offline demo (no model connected)'}</dd></div>
       </dl>
      </section>}
     </div>
    </div>
   </Dialog.Popup>
  </Dialog.Portal>
 </Dialog.Root>
}
