import {useEffect,useRef,useState} from 'react'
import {ArrowUp,Dialog,Download,ImageIcon,Settings2,X} from '@psape/ui'

import type {Aspect,ImageTrial} from './history'

const formats={square:{title:'Square',ratio:'1:1',w:900,h:900},portrait:{title:'Portrait',ratio:'4:5',w:800,h:1000},wide:{title:'Landscape',ratio:'16:9',w:1280,h:720}} as const
const starters=[
 {label:'Weekly announcement',hint:'An abstract backdrop',prompt:'Create an abstract paper-cut background for a weekly ministry announcement. Leave room for a headline.',aspect:'wide'},
 {label:'Lesson illustration',hint:'A scene without text',prompt:'Illustrate a quiet sunrise over layered hills for a ministry lesson. No text.',aspect:'square'},
 {label:'Group invitation',hint:'A warm portrait layout',prompt:'Create an abstract invitation background in terracotta and pale peach, with no text.',aspect:'portrait'}
] as const
const palettes=[['#273d35','#b1c9a2','#e8cf8f','#658970'],['#152b42','#b8c5a1','#f1d08f','#536e85'],['#673f39','#e1a998','#f0d8bc','#925c51']]
function sampleArtwork(aspect:Aspect,style:number){
 const {w,h}=formats[aspect]
 const [base,front,light,mid]=palettes[style]
 const art=[
  `<path fill="${mid}" d="M-70 660Q260 40 995 410V930H-70Z"/><path fill="${front}" d="M-70 860Q310 195 995 616V930H-70Z"/><path fill="${light}" d="M170 930Q560 420 995 680V930Z"/>`,
  `<circle cx="597" cy="361" r="132" fill="${light}"/><path fill="${mid}" d="M-50 645Q140 480 308 610T950 520V930H-50Z"/><path fill="${front}" d="M-50 780Q250 580 486 729T950 592V930H-50Z"/>`,
  `<rect x="236" y="194" width="429" height="660" rx="214" fill="${mid}"/><rect x="293" y="251" width="315" height="551" rx="157" fill="${front}"/><circle cx="450" cy="440" r="88" fill="${light}"/><path d="M340 672q110-151 220 0" fill="none" stroke="${light}" stroke-width="4"/>`
 ][style]
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 900 900" preserveAspectRatio="xMidYMid slice"><defs><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="3" stitchTiles="stitch"/></filter></defs><rect width="900" height="900" fill="${base}"/>${art}<rect width="900" height="900" filter="url(#n)" opacity=".12" style="mix-blend-mode:soft-light"/></svg>`
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
}
const starterArtwork=starters.map((item,index)=>sampleArtwork(item.aspect,index))
type LocalReference={name:string;url:string}
const types=['image/png','image/jpeg','image/webp']
function styleFor(item:ImageTrial){
 const preset=starters.findIndex(s=>s.prompt===item.prompt)
 if(preset>=0&&!item.style)return preset
 return Array.from(item.style||item.prompt).reduce((n,c)=>n+(c.codePointAt(0)??0),0)%palettes.length
}
const artFor=(item:ImageTrial)=>sampleArtwork(item.aspect,styleFor(item))

export function ImageStudio({images,onAdd,onBack,historySaved}:{images:ImageTrial[];onAdd:(value:ImageTrial)=>void;onBack?:()=>void;historySaved:boolean}){
 const [prompt,setPrompt]=useState('')
 const [aspect,setAspect]=useState<Aspect>('square')
 const [style,setStyle]=useState('')
 const [reference,setReference]=useState<LocalReference|null>(null)
 const [referenceNote,setReferenceNote]=useState('')
 const [selected,setSelected]=useState<ImageTrial|null>(null)
 const input=useRef<HTMLTextAreaElement>(null)
 const picker=useRef<HTMLInputElement>(null)
 const options=useRef<HTMLDetailsElement>(null)
 const lastResult=useRef<HTMLButtonElement|null>(null)
 const reuseFocus=useRef(false)
 const stage=useRef<HTMLDivElement>(null)
 const pending=images.some(item=>item.pending)
 useEffect(()=>()=>{if(reference?.url)URL.revokeObjectURL(reference.url)},[reference?.url])
 function create(){
  const text=prompt.trim()
  if(!text||pending)return
  onAdd({id:crypto.randomUUID(),prompt:text,aspect,style:style.trim(),referenceName:reference?.name})
  if(options.current)options.current.open=false
  setPrompt('')
  stage.current?.scrollTo?.({top:0})
 }
 const prefill=(text:string,ratio:Aspect)=>{setPrompt(text);setAspect(ratio);input.current?.focus()}
 const reuse=(item:ImageTrial)=>{
  reuseFocus.current=true
  prefill(item.prompt,item.aspect);setStyle(item.style)
  if(reference?.name!==item.referenceName){
   setReference(null)
   setReferenceNote(item.referenceName?'Reattach '+item.referenceName+' to reuse the reference.':'')
  }
  setSelected(null)
 }
 return <section className="image-workspace" aria-label="Image workspace">
  <div ref={stage} className="image-stage">
   {onBack&&<button className="image-return" onClick={onBack}>Return to conversation</button>}
   {!historySaved&&<p className="image-storage-warning" role="alert">Image history couldn’t be saved on this browser.</p>}
   {images.length===0?<div className="image-welcome">
    <h1>What would you like to make?</h1>
    <p>Start with a prompt, or try one of these ideas.</p>
    <div className="image-starters">{starters.map((idea,i)=><button type="button" className="image-starter" key={idea.label} onClick={()=>prefill(idea.prompt,idea.aspect)}>
     <img src={starterArtwork[i]} alt=""/><span><strong>{idea.label}</strong><small>{idea.hint}</small></span>
    </button>)}</div>
   </div>:<div className="image-library"><h1>Your images</h1><ul className="image-grid">
    {images.map(item=><li key={item.id}>{item.pending?<div className="image-card image-card-pending" role="status" aria-label="Preparing sample preview">
      <div className="image-skeleton"/><span>Preparing sample…</span>
     </div>:<button className="image-card" aria-label={'View preview: '+item.prompt} onClick={event=>{lastResult.current=event.currentTarget;reuseFocus.current=false;setSelected(item)}}>
      <img src={artFor(item)} alt="" loading="lazy"/><span title={item.prompt}>{item.prompt}</span>
     </button>}</li>)}
   </ul></div>}
  </div>

  <div className="image-dock">
   <form className="image-composer" onSubmit={e=>{e.preventDefault();create()}}>
    <textarea ref={input} aria-label="Describe your image" rows={2} value={prompt} maxLength={700} placeholder="Describe the image you want to make…" onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.nativeEvent.isComposing){e.preventDefault();create()}}}/>
    <div className="image-composer-actions">
     <div className="image-composer-tools">
      <label className="image-format"><ImageIcon size={15} aria-hidden/><select aria-label="Aspect ratio" value={aspect} onChange={e=>setAspect(e.target.value as Aspect)}>{Object.entries(formats).map(([id,o])=><option key={id} value={id}>{o.ratio} {o.title}</option>)}</select></label>
      <details ref={options} className="image-style" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus()}}}>
       <summary className="image-format"><Settings2 size={15} aria-hidden/>Style &amp; reference{(style.trim()||reference)&&<span className="image-option-dot" aria-label="Set"/>}</summary>
       <div className="image-style-panel">
        <label><strong>Style direction</strong><textarea aria-label="Style direction" maxLength={350} rows={2} placeholder="Soft grain, warm light, editorial photography…" value={style} onChange={e=>setStyle(e.target.value)}/></label>
        <div className="image-reference"><strong>Reference image</strong>
         <input ref={picker} hidden tabIndex={-1} type="file" aria-label="Reference image file" accept={types.join(',')} onChange={e=>{
          const file=e.target.files?.[0];e.target.value=''
          if(!file)return
          if(!types.includes(file.type)||file.size>8*1024*1024){setReferenceNote('Choose a PNG, JPEG or WebP up to 8 MB.');return}
          setReferenceNote('');setReference({name:file.name,url:URL.createObjectURL(file)})
         }}/>
         {reference?<div className="image-ref-row"><img src={reference.url} alt=""/><span title={reference.name}>{reference.name}</span><button type="button" className="quiet-button" onClick={()=>picker.current?.click()}>Replace</button><button type="button" className="icon-button" aria-label="Remove reference image" onClick={()=>{setReference(null);setReferenceNote('')}}><X size={16} aria-hidden/></button></div>:<button type="button" className="quiet-button image-attach" onClick={()=>picker.current?.click()}>Add reference</button>}
         <small>The reference stays on this device and isn’t used to generate the local sample.</small>
        </div>
       </div>
      </details>
     </div>
     <button type="submit" className="studio-primary image-create" disabled={!prompt.trim()||pending}>{pending?'Preparing…':'Create preview'}<ArrowUp size={16} aria-hidden/></button>
    </div>
   </form>
   {referenceNote&&<p className="image-disclosure" role="status">{referenceNote}</p>}
   <p className="image-disclosure">Local samples only. No image model connected.</p>
  </div>
  <Dialog.Root open={Boolean(selected)} onOpenChange={open=>{if(!open)setSelected(null)}}>
   <Dialog.Portal><Dialog.Backdrop className="image-viewer-backdrop"/>
    <Dialog.Popup className="image-viewer" finalFocus={()=>reuseFocus.current?input.current:lastResult.current}>
     <Dialog.Title className="sr-only">Image preview</Dialog.Title>
     {selected&&<>
      <div className="image-viewer-tools">
       <Dialog.Close className="image-viewer-close" aria-label="Close image preview"><X size={22} aria-hidden/></Dialog.Close>
       <div className="image-viewer-top-actions">
        <button type="button" className="image-viewer-action" onClick={()=>reuse(selected)}>Use prompt</button>
        <a className="image-viewer-action" download={'sample-'+selected.aspect+'.svg'} href={artFor(selected)}><Download size={17} aria-hidden/>Download SVG</a>
       </div>
      </div>
      <div className="image-viewer-canvas" onClick={event=>{if(event.target===event.currentTarget)setSelected(null)}}>
       <img src={artFor(selected)} alt="Abstract local sample artwork"/>
      </div>
      <div className="image-viewer-bottom">
       <details className="image-viewer-details"><summary>Prompt &amp; details</summary><div>
        <Dialog.Description>{selected.prompt}</Dialog.Description>
        <p>{formats[selected.aspect].ratio} · {formats[selected.aspect].title}</p>
        {selected.style&&<p><strong>Style:</strong> {selected.style}</p>}
        {selected.referenceName&&<p><strong>Reference:</strong> {selected.referenceName}</p>}
       </div></details>
      </div>
     </>}
    </Dialog.Popup>
   </Dialog.Portal>
  </Dialog.Root>
 </section>
}
