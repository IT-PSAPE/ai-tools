import {useEffect,useRef,useState} from 'react'
import {BookOpen,ChartNoAxesCombined,ClipboardCheck,Composer,Dialog,Settings2,X,Button} from '@psape/ui'
import {localPreview,type Area,type DraftProvider} from '@psape/ai'
import {areaLabel,type Thread,type Turn} from './conversations'

const suggestions={
 moev:[{label:'Review a BB lesson',text:'Help me review a synthetic lesson response against a checklist.',Icon:ClipboardCheck},{label:'Explain progression',text:'Help me explain the progression figures for a set of groups.',Icon:ChartNoAxesCombined}],
 moed:[{label:'Draft an exam update',text:'Help me draft a weekly exam performance update.',Icon:ChartNoAxesCombined},{label:'Plan an education follow-up',text:'Help me turn attendance and assignment observations into next steps.',Icon:BookOpen}]
}
export function ChatPage({thread,guidance,setGuidance,setArea,onTurn,onFinish,provider=localPreview}:{
 thread:Thread;guidance:string;setGuidance:(value:string)=>void;setArea:(area:Area)=>void;
 onTurn:(turn:Turn)=>void;onFinish:(id:string,update:Pick<Turn,'response'|'failed'>)=>void;provider?:DraftProvider;
}) {
 const [prompt,setPrompt]=useState('')
 const [pending,setPending]=useState<null|string>(null)
 const input=useRef<HTMLTextAreaElement>(null)
 const end=useRef<HTMLDivElement>(null)
 const active=useRef<null|{cancel:()=>void}>(null)
 useEffect(()=>()=>active.current?.cancel(),[])
 useEffect(()=>{if(thread.turns.length)end.current?.scrollIntoView?.({block:'nearest'})},[thread.turns])
 const draft=async (value:string,existing?:Turn)=>{
   if(!value.trim()||active.current)return
   const id=existing?.id??crypto.randomUUID()
   let handle:ReturnType<typeof setTimeout>|undefined
   let rejectRequest:(reason:Error)=>void=()=>{}
   const interruption=new Promise<never>((_,reject)=>{rejectRequest=reject;handle=setTimeout(()=>reject(Error('timeout')),8000)})
   let mounted=true
   active.current={cancel:()=>{mounted=false;clearTimeout(handle);rejectRequest(Error('cancelled'));onFinish(id,{failed:true})}}
   if(!existing){onTurn({id,prompt:value});setPrompt('')}else onFinish(id,{failed:false})
   setPending(id)
   try{
     const d=await Promise.race([provider.draft({workspace:thread.workspace,area:thread.area,task:'chat',instruction:value,context:guidance}),interruption])
     if(mounted)onFinish(id,{response:d.text})
   }catch{if(mounted)onFinish(id,{failed:true})}
   finally{clearTimeout(handle);active.current=null;if(mounted)setPending(null)}
 }
 const empty=thread.turns.length===0
 return <section aria-label="Chat workspace" className={empty?'chat-page chat-empty':'chat-page chat-active'}>
   {!empty&&<div className="chat-scroll"><div className="chat-column"><ol className="conversation" aria-label="Conversation">
     {thread.turns.map(t=><li key={t.id} className="turn">
       <p className="user-bubble">{t.prompt}</p>
       {t.response&&<p className="assistant-message">{t.response}</p>}
       {t.id===pending&&<p className="assistant-message pending" role="status">Preparing a reply…</p>}
       {t.failed&&<div className="assistant-message" role="status">The reply didn’t finish. <Button className="secondary" onClick={()=>void draft(t.prompt,t)}>Retry</Button></div>}
     </li>)}
   </ol><div ref={end}/></div></div>}
   <div className="chat-dock"><div className="chat-column">
   {empty&&<h1>What can I help with?</h1>}
   <Composer.Root onSubmit={e=>{e.preventDefault();void draft(prompt.trim())}}>
    <Composer.Input ref={input} aria-label="Message" placeholder="Ask anything" value={prompt} maxLength={500} onChange={e=>setPrompt(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/>
    <Composer.Toolbar>
     <div className="flex flex-wrap items-center gap-2">
      {thread.workspace==='moed'&&<label className="context-pill"><span className="sr-only">Chat area</span><select value={thread.area} disabled={!empty} onChange={e=>setArea(e.target.value as Area)}><option value="exam">Exam</option><option value="education">Education</option></select></label>}
      {thread.workspace==='moev'&&<span className="context-pill">Lesson</span>}
      <Dialog.Root>
       <Dialog.Trigger className="quiet-button" title="Draft guidance" aria-label="Draft guidance"><Settings2 size={16} aria-hidden/><span>Guidance</span></Dialog.Trigger>
       <Dialog.Portal><Dialog.Backdrop className="overlay"/><Dialog.Popup className="guidance-dialog">
        <div className="flex items-start justify-between gap-4"><Dialog.Title className="text-lg font-semibold">{areaLabel[thread.area]} guidance</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close guidance"><X size={19}/></Dialog.Close></div>
        <Dialog.Description className="text-sm text-neutral-600">Draft instructions for this area. The preview keeps them in this tab only.</Dialog.Description>
        <label className="field mt-4"><span>Draft guidance for this area</span><textarea rows={5} value={guidance} onChange={e=>setGuidance(e.target.value)} maxLength={2000}/></label>
       </Dialog.Popup></Dialog.Portal>
      </Dialog.Root>
     </div>
     <Composer.Send disabled={!prompt.trim()||!!pending}/>
    </Composer.Toolbar>
   </Composer.Root>
   {empty&&<div className="suggestions">{suggestions[thread.workspace].map(({label,text,Icon})=><button className="suggestion" key={label} onClick={()=>{setPrompt(text);input.current?.focus()}}><Icon aria-hidden size={15}/>{label}</button>)}</div>}
   <p className="preview-note">Pilot preview. Replies are simulated. Use synthetic or de-identified data only.</p>
   </div></div>
 </section>
}
