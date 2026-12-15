import {useEffect,useRef,useState} from 'react'
import {ImageIcon,BookOpen,ChartNoAxesCombined,ClipboardCheck,Composer,Settings2,Button,FileText,ThumbsUp,PencilLine,Wrench} from '@psape/ui'
import {localPreview,type Area,type Artifact,type DraftProvider} from '@psape/ai'
import {type Thread,type Turn} from './conversations'
import {exportWord} from '../workspaces/workflow-utils'

const suggestions={
 moev:[{label:'Why fruit didn’t progress',text:'What are the main reasons fruit didn’t progress, and which group is most affected?',Icon:ChartNoAxesCombined},{label:'Explain progression',text:'Summarise EV progression for each group and the whole church.',Icon:ChartNoAxesCombined},{label:'Review a BB lesson',text:'Help me review a synthetic lesson response against a checklist.',Icon:ClipboardCheck}],
 moed:[{label:'Compare exam weeks',text:'Compare this week’s exam participation and scores with last week, including physical and online, and suggest next actions.',Icon:ChartNoAxesCombined},{label:'Attendance and assignments',text:'How are attendance and assignment submission trending?',Icon:BookOpen},{label:'Draft an exam update',text:'Write a weekly exam report document I can share with the team.',Icon:FileText}]
}
export type SaveFeedback=(turn:Turn,kind:'example'|'correction',correction?:string)=>void
const documentText=(d:Artifact)=>d.sections.map(s=>s.heading+'\n'+s.body).join('\n\n')
export function ChatPage({thread,guidance,memoryTitles,onMemory,onImages,setArea,onTurn,onFinish,provider=localPreview,live=false,modelLabel,timeoutMs=8000,onFeedback}:{
 thread:Thread;guidance:string;memoryTitles:string[];onMemory:()=>void;onImages:()=>void;setArea:(area:Area)=>void;
 onTurn:(turn:Turn)=>void;onFinish:(id:string,update:Partial<Turn>)=>void;provider?:DraftProvider;live?:boolean;modelLabel?:string;timeoutMs?:number;onFeedback?:SaveFeedback
}) {
 const [prompt,setPrompt]=useState('')
 const [pending,setPending]=useState<null|string>(null)
 const [correcting,setCorrecting]=useState('')
 const [docError,setDocError]=useState('')
 const input=useRef<HTMLTextAreaElement>(null)
 const end=useRef<HTMLDivElement>(null)
 const active=useRef<null|{cancel:()=>void}>(null)
 useEffect(()=>()=>active.current?.cancel(),[])
 useEffect(()=>{if(thread.turns.length)end.current?.scrollIntoView?.({block:'nearest'})},[thread.turns])
 const draft=async (value:string,existing?:Turn)=>{
   if(!value.trim()||active.current)return
   const id=existing?.id??crypto.randomUUID()
   const before=existing?thread.turns.slice(0,thread.turns.findIndex(t=>t.id===existing.id)):thread.turns
   let handle:ReturnType<typeof setTimeout>|undefined
   let rejectRequest:(reason:Error)=>void=()=>{}
   const interruption=new Promise<never>((_,reject)=>{rejectRequest=reject;handle=setTimeout(()=>reject(Error('timeout')),timeoutMs)})
   let mounted=true
   active.current={cancel:()=>{mounted=false;clearTimeout(handle);rejectRequest(Error('cancelled'));onFinish(id,{failed:true})}}
   if(!existing){onTurn({id,prompt:value});setPrompt('')}else onFinish(id,{failed:false})
   setPending(id)
   try{
     const d=await Promise.race([provider.draft({workspace:thread.workspace,area:thread.area,task:'chat',instruction:value,context:guidance,history:before.map(t=>({prompt:t.prompt,response:t.response}))}),interruption])
     if(mounted)onFinish(id,{response:d.text,steps:d.steps?.map(s=>({label:s.label,ok:s.ok})),documents:d.artifacts,
       tokens:d.usage?d.usage.inputTokens+d.usage.outputTokens:undefined,guidance:d.guidanceUsed})
   }catch{if(mounted)onFinish(id,{failed:true})}
   finally{clearTimeout(handle);active.current=null;if(mounted)setPending(null)}
 }
 const empty=thread.turns.length===0
 return <section aria-label="Chat workspace" className={empty?'chat-page chat-empty':'chat-page chat-active'}>
   {!empty&&<div className="chat-scroll"><div className="chat-column"><ol className="conversation" aria-label="Conversation">
     {thread.turns.map(t=><li key={t.id} className="turn">
       <p className="user-bubble">{t.prompt}</p>
       {t.response&&<div className="assistant-turn">
        {t.steps&&t.steps.length>0&&<details className="tool-steps"><summary><Wrench size={13} aria-hidden/>Used {t.steps.length===1?t.steps[0].label.toLowerCase():t.steps.length+' tools'}</summary>
         <ul>{t.steps.map((s,i)=><li key={i} data-ok={s.ok}>{s.label}{s.ok?'':' (failed)'}</li>)}</ul></details>}
        <p className="assistant-message">{t.response}</p>
        {t.documents?.map((d,i)=><button key={i} className="doc-chip" onClick={()=>void exportWord(d.title,'DRAFT · Requires lead review\n\n'+documentText(d)).catch(()=>setDocError('Could not export the document. Please try again.'))}><FileText size={16} aria-hidden/>{d.title} · Download Word draft</button>)}
        <div className="reply-meta">
         {t.guidance&&t.guidance.length>0&&<span title={t.guidance.join(', ')}>Used {t.guidance.length} memory {t.guidance.length===1?'item':'items'}</span>}
         {t.tokens!==undefined&&<span>{t.tokens.toLocaleString()} tokens</span>}
         {onFeedback&&(t.saved?<span role="status">{t.saved==='example'?'Saved as a draft example in Memory':'Correction saved as a draft in Memory'}</span>:<>
          <button type="button" className="quiet-button" onClick={()=>onFeedback(t,'example')}><ThumbsUp size={13} aria-hidden/>Good example</button>
          <button type="button" className="quiet-button" aria-expanded={correcting===t.id} onClick={()=>setCorrecting(c=>c===t.id?'':t.id)}><PencilLine size={13} aria-hidden/>Correct it</button>
         </>)}
        </div>
        {correcting===t.id&&<form className="correction" onSubmit={e=>{e.preventDefault();const v=String(new FormData(e.currentTarget).get('correction')??'').trim();if(v){onFeedback?.(t,'correction',v);setCorrecting('')}}}>
         <label className="sr-only" htmlFor={'fix-'+t.id}>What should the answer have said?</label>
         <textarea id={'fix-'+t.id} name="correction" rows={3} maxLength={1500} placeholder="What should the answer have said? This becomes a draft in Memory for a lead to approve." autoFocus/>
         <div><Button type="submit">Save correction</Button></div>
        </form>}
       </div>}
       {t.id===pending&&<p className="assistant-message pending" role="status">Preparing a reply…</p>}
       {t.failed&&<div className="assistant-message" role="status">The reply didn’t finish. <Button className="secondary" onClick={()=>void draft(t.prompt,t)}>Retry</Button></div>}
     </li>)}
   </ol>{docError&&<p role="alert" className="workbook-error">{docError}</p>}<div ref={end}/></div></div>}
   <div className="chat-dock"><div className="chat-column">
   {empty&&<h1>What can I help with?</h1>}
   <Composer.Root onSubmit={e=>{e.preventDefault();void draft(prompt.trim())}}>
    <Composer.Input ref={input} aria-label="Message" placeholder="Ask anything" value={prompt} maxLength={2000} onChange={e=>setPrompt(e.target.value)}
      onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();e.currentTarget.form?.requestSubmit()}}}/>
    <Composer.Toolbar>
     <div className="flex flex-wrap items-center gap-2">
      {thread.workspace==='moed'&&<label className="context-pill"><span className="sr-only">Chat area</span><select value={thread.area} disabled={!empty} onChange={e=>setArea(e.target.value as Area)}><option value="exam">Exam</option><option value="education">Education</option></select></label>}
      {thread.workspace==='moev'&&<span className="context-pill">Lesson</span>}
      <button type="button" className="quiet-button" onClick={onMemory}><Settings2 size={16} aria-hidden/>Guidance</button>
      <button type="button" className="quiet-button" onClick={onImages}><ImageIcon size={16} aria-hidden/>Create image</button>
     </div>
     <Composer.Send disabled={!prompt.trim()||!!pending}/>
    </Composer.Toolbar>
   </Composer.Root>
   {empty&&<div className="suggestions">{suggestions[thread.workspace].map(({label,text,Icon})=><button className="suggestion" key={label} onClick={()=>{setPrompt(text);input.current?.focus()}}><Icon aria-hidden size={15}/>{label}</button>)}</div>}
   {memoryTitles.length>0&&<details className="context-details"><summary>Context available</summary><p>Approved context: {memoryTitles.join(" · ")}</p></details>}
   <p className="preview-note">{live?`Replies from ${modelLabel??'a hosted model'}. Figures come from your workbook. Review drafts before sharing.`:'Offline demo replies built from your workbook figures. No AI model is connected.'}</p>
   </div></div>
 </section>
}
