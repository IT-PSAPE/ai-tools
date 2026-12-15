import {useEffect,useRef,useState,type ReactNode} from 'react'
import {Brain,Button,ChartNoAxesCombined,Check,ChevronDown,ClipboardCheck,Composer,Copy,Download,FileText,IconButton,ImageIcon,Menu,MenuItem,MenuPopup,PencilLine,Plus,TextArea,ThumbsUp,Wrench,BookOpen,Square} from '@psape/ui'
import {localPreview,type Area,type Artifact,type DraftProvider} from '@psape/ai'
import {areaLabel,type Thread,type Turn} from './conversations'
import {RichText} from './rich-text'
import {exportWord,PageAlert} from '../workspaces/workflow-utils'
import {BrandMark} from '../navigation'

// Replies keep running when the page closes, and unsent text is kept per chat, for as long as the tab is open.
const running=new Map<string,{cancel:()=>void}>()
const drafts=new Map<string,string>()
/** Stop any reply still running for these turns, used when their chat is deleted. */
export function stopReplies(turnIds:string[]){for(const id of turnIds)running.get(id)?.cancel()}

const suggestions={
 moev:[{label:'Why fruit didn’t progress',text:'What are the main reasons fruit didn’t progress, and which group is most affected?',Icon:ChartNoAxesCombined},{label:'Progression by group',text:'Summarise EV progression for each group and the whole church.',Icon:ChartNoAxesCombined},{label:'Review a BB lesson',text:'What makes a strong BB lesson response? Give me a short checklist.',Icon:ClipboardCheck}],
 moed:[{label:'Compare exam weeks',area:'exam' as Area,text:'Compare this week’s exam participation and scores with last week, including in-person and online, and suggest next actions.',Icon:ChartNoAxesCombined},{label:'Attendance and assignments',area:'education' as Area,text:'How are attendance and assignment submission trending?',Icon:BookOpen},{label:'Draft an exam update',area:'exam' as Area,text:'Write a weekly exam report document I can share with the team.',Icon:FileText}]
}
export type SaveFeedback=(turn:Turn,kind:'example'|'correction',correction?:string)=>void
const phrases:Record<string,string>={'Exam comparison':'checked exam figures','Education summary':'checked attendance and assignments','Progression summary':'checked progression figures',
 'Reasons fruit didn’t progress':'checked why fruit didn’t progress','BB lesson checklist':'checked the BB checklist','Word document':'drafted a Word document','Approved guidance':'read approved guidance'}
const stepSummary=(labels:string[])=>{const p=[...new Set(labels.map(l=>phrases[l]??l.toLowerCase()))];const t=p.length>1?p.slice(0,-1).join(', ')+' and '+p.at(-1):p[0];return t[0].toUpperCase()+t.slice(1)}
const documentText=(d:Artifact)=>d.sections.map(s=>s.heading+'\n'+s.body).join('\n\n')

export function ChatPage({thread,header,guidance='',memoryTitles,onMemory,onImages,setArea,onTurn,onFinish,provider=localPreview,timeoutMs=8000,onFeedback,initialPrompt='',memorySaved=true}:{
 thread:Thread;header?:(title:string)=>ReactNode;guidance?:string;memoryTitles:string[];onMemory:()=>void;onImages:()=>void;setArea:(area:Area)=>void;
 onTurn:(turn:Turn)=>void;onFinish:(id:string,update:Partial<Turn>)=>void;provider?:DraftProvider;live?:boolean;modelLabel?:string;timeoutMs?:number;onFeedback?:SaveFeedback;initialPrompt?:string;memorySaved?:boolean
}) {
 const [prompt,setPromptState]=useState(()=>initialPrompt||drafts.get(thread.id)||'')
 const setPrompt=(v:string)=>{drafts.set(thread.id,v);setPromptState(v)}
 const [announce,setAnnounce]=useState('')
 const [pending,setPending]=useState<null|string>(null)
 const [correcting,setCorrecting]=useState('')
 const [copied,setCopied]=useState('')
 const [docError,setDocError]=useState('')
 const [fixError,setFixError]=useState('')
 const input=useRef<HTMLTextAreaElement>(null)
 const end=useRef<HTMLDivElement>(null)
 const live=thread.turns.find(t=>running.has(t.id))
 const mountedRef=useRef(true)
 useEffect(()=>{mountedRef.current=true;return ()=>{mountedRef.current=false}},[])
 useEffect(()=>{if(initialPrompt)input.current?.focus()},[initialPrompt])
 // Follow new messages and replies, but leave the reader where they are when they act on an older reply.
 const lastTurn=thread.turns.at(-1),settled=lastTurn?!!lastTurn.response||!!lastTurn.failed:false
 useEffect(()=>{if(thread.turns.length)end.current?.scrollIntoView?.({block:'end'})},[thread.turns.length,pending,settled])
 const draft=async (value:string,existing?:Turn)=>{
   if(!value.trim()||live)return
   const id=existing?.id??crypto.randomUUID()
   const before=existing?thread.turns.slice(0,thread.turns.findIndex(t=>t.id===existing.id)):thread.turns
   let handle:ReturnType<typeof setTimeout>|undefined
   let rejectRequest:(reason:Error)=>void=()=>{}
   const interruption=new Promise<never>((_,reject)=>{rejectRequest=reject;handle=setTimeout(()=>reject(Error('timeout')),timeoutMs)})
   let stopped=false
   running.set(id,{cancel:()=>{stopped=true;clearTimeout(handle);rejectRequest(Error('cancelled'));running.delete(id);onFinish(id,{failed:true,stopped:true});if(mountedRef.current)setPending(null)}})
   if(!existing){onTurn({id,prompt:value});setPrompt('')}else onFinish(id,{failed:false,stopped:false})
   setPending(id)
   try{
     const d=await Promise.race([provider.draft({workspace:thread.workspace,area:thread.area,task:'chat',instruction:value,context:guidance,history:before.map(t=>({prompt:t.prompt,response:t.response}))}),interruption])
     if(!stopped)onFinish(id,{response:d.text,steps:d.steps?.map(s=>({label:s.label,ok:s.ok})),documents:d.artifacts,
       tokens:d.usage?d.usage.inputTokens+d.usage.outputTokens:undefined,guidance:d.guidanceUsed})
     if(!stopped&&mountedRef.current){setAnnounce('');setTimeout(()=>{if(mountedRef.current)setAnnounce('Reply ready')},60)}
   }catch{if(!stopped)onFinish(id,{failed:true})}
   finally{clearTimeout(handle);running.delete(id);if(mountedRef.current)setPending(null)}
 }
 const copy=(t:Turn)=>{const done=(v:string)=>{setCopied(v);setTimeout(()=>setCopied(c=>c===v?'':c),1800)}
   if(!navigator.clipboard){done('x'+t.id);return}
   void navigator.clipboard.writeText(t.response??'').then(()=>done(t.id),()=>done('x'+t.id))}
 const empty=thread.turns.length===0
 const waiting=thread.turns.some(t=>!t.response&&!t.failed)
 const stop=()=>{if(live)running.get(live.id)?.cancel()}
 const isMoed=thread.workspace==='moed'

 const tools=<Menu.Root>
  <Menu.Trigger className="ui-icon-btn" aria-label="Add" title="Add"><Plus size={19} aria-hidden/></Menu.Trigger>
  <MenuPopup side="top">
   <MenuItem onClick={onImages}><ImageIcon size={16} aria-hidden/>Create an image</MenuItem>
   <MenuItem onClick={onMemory} title={memoryTitles.join(' · ')||undefined}><Brain size={16} aria-hidden/>Memory and guidance{memoryTitles.length>0&&<span className="menu-meta">{memoryTitles.length} in use</span>}</MenuItem>
  </MenuPopup>
 </Menu.Root>
 const TopicIcon=thread.area==='education'?BookOpen:ChartNoAxesCombined
 const topic=isMoed&&<Menu.Root>
  <Menu.Trigger className="ui-chip" aria-label={'Topic: '+areaLabel[thread.area]} title="The topic picks which memory and guidance the reply follows"><TopicIcon size={14} aria-hidden/>{areaLabel[thread.area]}</Menu.Trigger>
  <MenuPopup side="top">
   <Menu.Group><Menu.GroupLabel className="ui-menu-label">Topic for memory and guidance</Menu.GroupLabel>
    <Menu.RadioGroup value={thread.area} onValueChange={v=>setArea(v as Area)}>
     {(['exam','education'] as Area[]).map(a=><Menu.RadioItem key={a} value={a} className="ui-menu-item">{a==='exam'?<ChartNoAxesCombined size={16} aria-hidden/>:<BookOpen size={16} aria-hidden/>}{areaLabel[a]}<Menu.RadioItemIndicator className="ui-menu-check"><Check size={15} aria-hidden/></Menu.RadioItemIndicator></Menu.RadioItem>)}
    </Menu.RadioGroup>
   </Menu.Group>
  </MenuPopup>
 </Menu.Root>
 const composer=<Composer.Root onSubmit={e=>{e.preventDefault();void draft(prompt.trim())}}>
  <Composer.Input ref={input} aria-label="Message" placeholder={'Ask '+(isMoed?'MOED':'MoEV')+' anything'} value={prompt} maxLength={2000} onChange={e=>setPrompt(e.target.value)}/>
  <Composer.Bar tools={<>{tools}{topic}</>}>{live?<button type="button" className="ui-send" aria-label="Stop reply" title="Stop reply" onClick={stop}><Square size={13} fill="currentColor" aria-hidden/></button>
   :<Composer.Send disabled={!prompt.trim()||waiting}/>}</Composer.Bar>
 </Composer.Root>

 return <section aria-label="Chat" className="canvas" data-empty={empty||undefined}>
  {header?.(empty?'':thread.title?.trim()||thread.turns[0].prompt)}
  {empty?<div className="canvas-hero">
   <BrandMark workspace={thread.workspace} size={44}/>
   <h1>{thread.workspace==='moev'?'What shall we work on today?':'What can I help you prepare today?'}</h1>
   {composer}
   <div className="suggestions">{suggestions[thread.workspace].map(({label,text,Icon,...s})=><button className="ui-chip" key={label} onClick={()=>{const a=(s as {area?:Area}).area;if(a&&a!==thread.area)setArea(a);setPrompt(text);input.current?.focus()}}><Icon aria-hidden size={15}/>{label}</button>)}</div>
  </div>:<>
   <div className="canvas-scroll"><div className="column">
    <ol className="conversation" aria-label="Conversation">
     {thread.turns.map(t=><li key={t.id} className="turn">
      <p className="user-bubble">{t.prompt}</p>
      {t.response&&<div className="reply">
       {t.steps&&t.steps.length>0&&<details className="reply-steps">
        <summary><Wrench size={14} aria-hidden/>{stepSummary(t.steps.map(s=>s.label))}<ChevronDown size={14} aria-hidden className="reply-steps-chevron"/></summary>
        <ul>
         {t.steps.map((s,i)=><li key={i} data-ok={s.ok}>{s.label}{s.ok?'':' (failed)'}</li>)}
         {t.guidance&&t.guidance.length>0&&<li>Followed approved memory: {t.guidance.join(', ')}</li>}
        </ul>
       </details>}
       <RichText text={t.response}/>
       {t.documents?.map((d,i)=><button key={i} className="doc-card" onClick={()=>void exportWord(d.title,'DRAFT · Requires lead review\n\n'+documentText(d)).catch(()=>setDocError('The document couldn’t be downloaded. Try again.'))}>
        <span className="doc-card-icon"><FileText size={18} aria-hidden/></span><span className="doc-card-text"><strong>{d.title}</strong><small>Word document</small></span><Download size={17} aria-hidden className="doc-card-action"/>
        <span className="sr-only">Download</span>
       </button>)}
       <div className="reply-actions">
        <IconButton size="sm" label={copied===t.id?'Copied':copied==='x'+t.id?'Couldn’t copy. Select the text instead.':'Copy reply'} onClick={()=>copy(t)}>{copied===t.id?<Check size={15} aria-hidden/>:<Copy size={15} aria-hidden/>}</IconButton>
        {onFeedback&&!t.saved&&<>
         <IconButton size="sm" label="Good example" onClick={()=>onFeedback(t,'example')}><ThumbsUp size={15} aria-hidden/></IconButton>
         <IconButton size="sm" label="Correct it" aria-expanded={correcting===t.id} onClick={()=>setCorrecting(c=>c===t.id?'':t.id)}><PencilLine size={15} aria-hidden/></IconButton>
        </>}
        {t.saved&&<span role="status" className="reply-saved"><Check size={14} aria-hidden/>{!memorySaved?'Added to Memory for now, but it couldn’t be saved in this browser':t.saved==='example'?'Saved as an example draft':'Correction saved as a draft'}<button type="button" className="reply-saved-link" onClick={onMemory}>Review in Memory</button></span>}
       </div>
       {correcting===t.id&&<form className="correction" onSubmit={e=>{e.preventDefault();const v=String(new FormData(e.currentTarget).get('correction')??'').trim();if(v){onFeedback?.(t,'correction',v);setCorrecting('')}else setFixError('Write what the answer should have said.')}}>
        <label className="ui-field-label" htmlFor={'fix-'+t.id}>What should the answer have said?</label>
        <TextArea id={'fix-'+t.id} name="correction" rows={3} maxLength={1500} aria-describedby={'fix-hint-'+t.id} autoFocus onChange={()=>setFixError('')}/>
        <span id={'fix-hint-'+t.id} className={fixError?'ui-field-hint correction-error':'ui-field-hint'} role={fixError?'alert':undefined}>{fixError||'A lead approves it in Memory before chat uses it.'}</span>
        <div className="correction-actions"><Button variant="ghost" size="sm" onClick={()=>setCorrecting('')}>Cancel</Button><Button type="submit" size="sm">Save correction</Button></div>
       </form>}
      </div>}
      {(t.id===pending||!t.response&&!t.failed)&&<p className="reply-pending" role="status"><span className="dots" aria-hidden><i/><i/><i/></span>Preparing a reply…</p>}
      {t.failed&&<div className="reply-failed" role="status">{t.stopped?'You stopped this reply.':'The reply didn’t finish.'} <Button variant="secondary" size="sm" disabled={!!live} title={live?'Wait for the current reply to finish':undefined} onClick={()=>void draft(t.prompt,t)}>Retry</Button></div>}
     </li>)}
    </ol>
    <div ref={end}/>
    <p className="sr-only" aria-live="polite">{announce}</p>
   </div></div>
   <div className="canvas-dock"><div className="column">{docError&&<PageAlert onDismiss={()=>setDocError('')}>{docError}</PageAlert>}{composer}</div></div>
  </>}
 </section>
}
