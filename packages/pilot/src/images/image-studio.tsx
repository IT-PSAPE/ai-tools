import {useEffect,useRef,useState,type ReactNode} from 'react'
import {BrandMark} from '../navigation'
import {Button,Check,Composer,ConfirmDialog,Dialog,Download,Field,IconButton,Menu,MenuItem,MenuPopup,Plus,Popover,RectangleHorizontal,RectangleVertical,Square,TextArea,Trash2,Upload,Wand2,X} from '@psape/ui'
import type {Workspace} from '@psape/domain'
import type {Aspect,ImageTrial} from './history'
import {PageAlert} from '../workspaces/workflow-utils'
import {loadLocal,saveLocal} from '../local-data'

const formats={square:{title:'Square',ratio:'1:1',w:900,h:900,Icon:Square},portrait:{title:'Portrait',ratio:'4:5',w:800,h:1000,Icon:RectangleVertical},wide:{title:'Landscape',ratio:'16:9',w:1280,h:720,Icon:RectangleHorizontal}} as const
const starters=[
 {label:'Weekly announcement',prompt:'Create an abstract paper-cut background for a weekly ministry announcement. Leave room for a headline.',aspect:'wide'},
 {label:'Lesson illustration',prompt:'Illustrate a quiet sunrise over layered hills for a ministry lesson. No text.',aspect:'square'},
 {label:'Group invitation',prompt:'Create an abstract invitation background in warm, bright colours, with no text.',aspect:'portrait'}
] as const
/** Sample palettes follow each app's skin: leaves and fruit for MoEV, blue and gold for MOED. */
const palettes:Record<Workspace,string[][]>={
 moev:[['#24502e','#8fc07a','#f6c35b','#4f8a4a'],['#2f6a3a','#cfe5a8','#f39a3e','#5f9b52'],['#7a3b1e','#f3a35f','#fde2b5','#c8662a']],
 moed:[['#14305f','#8fb0e3','#e9c46a','#3a62a8'],['#0f2547','#d7e3f6','#c8962a','#28508f'],['#1d3c78','#f2e2b4','#e0b44c','#5a80c4']],
}
function sampleArtwork(workspace:Workspace,aspect:Aspect,style:number){
 const {w,h}=formats[aspect]
 const [base,front,light,mid]=palettes[workspace][style]
 const art=[
  `<path fill="${mid}" d="M-70 660Q260 40 995 410V930H-70Z"/><path fill="${front}" d="M-70 860Q310 195 995 616V930H-70Z"/><path fill="${light}" d="M170 930Q560 420 995 680V930Z"/>`,
  `<circle cx="597" cy="361" r="132" fill="${light}"/><path fill="${mid}" d="M-50 645Q140 480 308 610T950 520V930H-50Z"/><path fill="${front}" d="M-50 780Q250 580 486 729T950 592V930H-50Z"/>`,
  `<rect x="236" y="194" width="429" height="660" rx="214" fill="${mid}"/><rect x="293" y="251" width="315" height="551" rx="157" fill="${front}"/><circle cx="450" cy="440" r="88" fill="${light}"/><path d="M340 672q110-151 220 0" fill="none" stroke="${light}" stroke-width="4"/>`
 ][style]
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 900 900" preserveAspectRatio="xMidYMid slice"><defs><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" stitchTiles="stitch"/></filter></defs><rect width="900" height="900" fill="${base}"/>${art}<rect width="900" height="900" filter="url(#n)" opacity=".12" style="mix-blend-mode:soft-light"/></svg>`
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}
const viewerTitle=(prompt:string)=>{const words=prompt.replace(/^(create|make|design|draw)\s+(an?\s+)?/i,'').split(/\s+/).slice(0,6).join(' ').replace(/[.,;:]$/,'');return words?words[0].toUpperCase()+words.slice(1)+(prompt.split(/\s+/).length>6?'…':''):'Image'}
type LocalReference={name:string;url:string}
// The reference image stays while the app is open, so moving between pages keeps it. The look is saved in this browser.
let keptReference:LocalReference|null=null
// The prompt being written is kept too, like chat keeps unsent text.
let keptPrompt=''
const types=['image/png','image/jpeg','image/webp']
function styleFor(item:ImageTrial){
 const preset=starters.findIndex(s=>s.prompt===item.prompt)
 if(preset>=0&&!item.style)return preset
 return Array.from(item.style||item.prompt).reduce((n,c)=>n+(c.codePointAt(0)??0),0)%3
}

export function ImageStudio({workspace,images,onAdd,onDelete,header,historySaved}:{workspace:Workspace;images:ImageTrial[];onAdd:(value:ImageTrial)=>void;onDelete:(id:string)=>void;header:ReactNode;historySaved:boolean}){
 const [deleting,setDeleting]=useState(false)
 const [ready,setReady]=useState('')
 const pendingCount=images.filter(i=>i.pending).length
 const wasPending=useRef(pendingCount)
 useEffect(()=>{let t:ReturnType<typeof setTimeout>|undefined
  if(wasPending.current>pendingCount){setReady('');t=setTimeout(()=>setReady('Image ready'),60)}
  wasPending.current=pendingCount;return()=>clearTimeout(t)},[pendingCount])
 const [prompt,setPrompt]=useState(()=>keptPrompt)
 useEffect(()=>{keptPrompt=prompt},[prompt])
 const [aspect,setAspect]=useState<Aspect>(()=>loadLocal('image-aspect',workspace,(v):v is Aspect=>typeof v==='string'&&v in formats,()=>'square'))
 const [style,setStyle]=useState(()=>loadLocal('image-style',workspace,(v):v is string=>typeof v==='string'&&v.length<=350,()=>''))
 useEffect(()=>{saveLocal('image-aspect',workspace,aspect)},[workspace,aspect])
 useEffect(()=>{saveLocal('image-style',workspace,style)},[workspace,style])
 const [reference,setReference]=useState<LocalReference|null>(()=>keptReference)
 const [referenceNote,setReferenceNote]=useState('')
 const [selected,setSelected]=useState<ImageTrial|null>(null)
 const input=useRef<HTMLTextAreaElement>(null)
 const picker=useRef<HTMLInputElement>(null)
 const lastResult=useRef<HTMLButtonElement|null>(null)
 const reuseFocus=useRef(false)
 const scroller=useRef<HTMLDivElement>(null)
 const pending=images.some(item=>item.pending)
 const art=(item:ImageTrial)=>sampleArtwork(workspace,item.aspect,styleFor(item))
 const shownUrl=useRef(reference?.url)
 useEffect(()=>{if(shownUrl.current&&shownUrl.current!==reference?.url)URL.revokeObjectURL(shownUrl.current);shownUrl.current=reference?.url;keptReference=reference},[reference])
 function create(){
  const text=prompt.trim()
  if(!text||pending)return
  onAdd({id:crypto.randomUUID(),prompt:text,aspect,style:style.trim(),referenceName:reference?.name})
  setPrompt('')
  scroller.current?.scrollTo?.({top:0,behavior:'smooth'})
 }
 const prefill=(text:string,ratio:Aspect)=>{setPrompt(text);setAspect(ratio);input.current?.focus()}
 const reuse=(item:ImageTrial)=>{
  reuseFocus.current=true
  // Only what the image had replaces the current look and reference, so a saved look isn't wiped.
  prefill(item.prompt,item.aspect);if(item.style)setStyle(item.style)
  if(item.referenceName&&reference?.name!==item.referenceName){
   setReference(null)
   setReferenceNote('Add '+item.referenceName+' again to use it as the reference.')
  }
  setSelected(null)
 }
 const Format=formats[aspect].Icon
  const tools=<>
  <input ref={picker} hidden tabIndex={-1} type="file" aria-label="Reference image file" accept={types.join(',')} onChange={e=>{
   const file=e.target.files?.[0];e.target.value=''
   if(!file)return
   if(!types.includes(file.type)||file.size>8*1024*1024){setReferenceNote('Choose a PNG, JPEG or WebP image up to 8 MB.');return}
   setReferenceNote('');setReference({name:file.name,url:URL.createObjectURL(file)})
  }}/>
  <Menu.Root>
   <Menu.Trigger className="ui-icon-btn" aria-label="Add" title="Add"><Plus size={19} aria-hidden/></Menu.Trigger>
   <MenuPopup side="top">
    <MenuItem onClick={()=>picker.current?.click()}><Upload size={16} aria-hidden/>{reference?'Replace reference image':'Add a reference image'}</MenuItem>
   </MenuPopup>
  </Menu.Root>
  <Menu.Root>
   <Menu.Trigger className="ui-chip" aria-label={'Aspect ratio: '+formats[aspect].title}><Format size={14} aria-hidden/>{formats[aspect].ratio}</Menu.Trigger>
   <MenuPopup side="top">
    <div className="ui-menu-label">Aspect ratio</div>
    {(Object.keys(formats) as Aspect[]).map(id=>{const F=formats[id].Icon;return <MenuItem key={id} onClick={()=>setAspect(id)}><F size={16} aria-hidden/>{formats[id].title}<span className="menu-meta">{formats[id].ratio}</span>{aspect===id&&<Check size={15} className="ui-menu-check" aria-hidden/>}</MenuItem>})}
   </MenuPopup>
  </Menu.Root>
  <Popover.Root>
   <Popover.Trigger className="ui-chip" data-active={style.trim()?true:undefined} aria-label={style.trim()?'Style (set)':'Style'}><Wand2 size={14} aria-hidden/>Style</Popover.Trigger>
   <Popover.Portal><Popover.Positioner side="top" align="start" sideOffset={8} className="ui-positioner"><Popover.Popup className="ui-popover style-popover">
    <Popover.Title className="popover-title">Style direction</Popover.Title>
    <Field label="Describe the look" hint="Used for every image until you clear it."><TextArea maxLength={350} rows={3} placeholder="Soft grain, warm light, paper cut-outs…" value={style} onChange={e=>setStyle(e.target.value)}/></Field>
    {style.trim()&&<Button variant="ghost" size="sm" onClick={()=>setStyle('')}>Clear style</Button>}
   </Popover.Popup></Popover.Positioner></Popover.Portal>
  </Popover.Root>
  {reference&&<span className="ui-chip attachment" title={reference.name}><img src={reference.url} alt=""/><span className="attachment-name">{reference.name}</span>
   <button type="button" className="attachment-remove" aria-label="Remove reference image" onClick={()=>{setReference(null);setReferenceNote('')}}><X size={13} aria-hidden/></button></span>}
 </>
 const composer=<Composer.Root onSubmit={e=>{e.preventDefault();create()}}>
  <Composer.Input ref={input} aria-label="Describe your image" value={prompt} maxLength={700} placeholder="Describe the image you want" onChange={e=>setPrompt(e.target.value)}/>
  <Composer.Bar tools={tools}><Composer.Send label="Create image" disabled={!prompt.trim()||pending}/></Composer.Bar>
 </Composer.Root>
 const notes=<>{referenceNote&&<PageAlert tone="warn" onDismiss={()=>setReferenceNote('')}>{referenceNote}</PageAlert>}{!historySaved&&<PageAlert tone="warn">Your images couldn’t be saved in this browser, so they’ll be gone when you close it.</PageAlert>}</>

 return <section className="canvas" aria-label="Images" data-empty={images.length===0||undefined}>
  {header}
  {images.length===0?<div className="canvas-hero">
   <BrandMark workspace={workspace} size={44}/>
   <h1>What would you like to make?</h1>
   {notes}{composer}
   <div className="starters">{starters.map((idea,i)=><button type="button" className="starter" key={idea.label} onClick={()=>prefill(idea.prompt,idea.aspect)}>
    <img src={sampleArtwork(workspace,idea.aspect,i)} alt=""/><span>{idea.label}</span>
   </button>)}</div>
  </div>:<>
   <div ref={scroller} className="canvas-scroll"><div className="gallery">
    {images.map(item=>item.pending?<div key={item.id} className="tile tile-pending" data-aspect={item.aspect} role="status" aria-label="Creating image"><span className="shimmer"/></div>
     :<button key={item.id} className="tile" data-aspect={item.aspect} aria-label={'Open image: '+item.prompt} onClick={event=>{lastResult.current=event.currentTarget;reuseFocus.current=false;setSelected(item)}}>
      <img src={art(item)} alt="" loading="lazy"/><span className="tile-caption">{item.prompt}</span>
     </button>)}
   </div></div>
   <div className="canvas-dock"><div className="column">{notes}{composer}</div></div>
  </>}
  <p className="sr-only" aria-live="polite">{ready}</p>
  <Dialog.Root open={Boolean(selected)} onOpenChange={open=>{if(!open)setSelected(null)}}>
   <Dialog.Portal><Dialog.Backdrop className="viewer-backdrop"/>
    <Dialog.Popup className="viewer" finalFocus={()=>reuseFocus.current?input.current:lastResult.current}>
     {selected&&<>
      <div className="viewer-stage" onClick={event=>{if(event.target===event.currentTarget)setSelected(null)}}>
       <img src={art(selected)} alt={'Image for: '+selected.prompt}/>
      </div>
      <aside className="viewer-panel">
       <div className="viewer-head"><Dialog.Title className="viewer-title">{viewerTitle(selected.prompt)}</Dialog.Title><Dialog.Close className="ui-icon-btn" aria-label="Close image"><X size={18} aria-hidden/></Dialog.Close></div>
       <Dialog.Description className="viewer-prompt">{selected.prompt}</Dialog.Description>
       <dl className="viewer-meta">
        <div><dt>Format</dt><dd>{formats[selected.aspect].title} · {formats[selected.aspect].ratio}</dd></div>
        {selected.style&&<div><dt>Style</dt><dd>{selected.style}</dd></div>}
        {selected.referenceName&&<div><dt>Reference</dt><dd>{selected.referenceName}</dd></div>}
       </dl>
       <div className="viewer-actions">
        <IconButton label="Delete image" onClick={()=>setDeleting(true)}><Trash2 size={17} aria-hidden/></IconButton>
        <Button variant="secondary" onClick={()=>reuse(selected)}>Use prompt</Button>
        <a className="ui-btn" data-variant="primary" download={'image-'+selected.aspect+'-'+selected.id.slice(-6)+'.svg'} href={art(selected)}><Download size={16} aria-hidden/>Download</a>
       </div>
      </aside>
      <ConfirmDialog open={deleting} danger title="Delete this image?" confirm="Delete" text="It will be removed from your images in this browser."
       onConfirm={()=>{onDelete(selected.id);reuseFocus.current=true;setSelected(null)}} onClose={()=>setDeleting(false)}/>
     </>}
    </Dialog.Popup>
   </Dialog.Portal>
  </Dialog.Root>
 </section>
}
