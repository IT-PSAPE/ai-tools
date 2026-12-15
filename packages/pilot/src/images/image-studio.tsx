import {useRef,useState} from 'react'
import {ArrowUp,Dialog,Download,ImageIcon,X} from '@psape/ui'

export type Aspect='square'|'portrait'|'wide'
export type ImageTrial={id:string;prompt:string;aspect:Aspect;url:string}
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
export function ImageStudio({images,onAdd,onBack}:{images:ImageTrial[];onAdd:(value:ImageTrial)=>void;onBack?:()=>void}){
 const [prompt,setPrompt]=useState('')
 const [aspect,setAspect]=useState<Aspect>('square')
 const [selected,setSelected]=useState<ImageTrial|null>(null)
 const [notice,setNotice]=useState('')
 const input=useRef<HTMLTextAreaElement>(null)
 const firstResult=useRef<HTMLButtonElement>(null)
 const lastResult=useRef<HTMLButtonElement|null>(null)
 const reuseFocus=useRef(false)
 const stage=useRef<HTMLDivElement>(null)
 const styleFor=(text:string)=>{const preset=starters.findIndex(s=>s.prompt===text);return preset>=0?preset:Array.from(text).reduce((n,c)=>n+(c.codePointAt(0)??0),0)%palettes.length}
 function create(){
  const text=prompt.trim()
  if(!text)return
  onAdd({id:crypto.randomUUID(),prompt:text,aspect,url:sampleArtwork(aspect,styleFor(text))})
  setNotice(images.length?'New sample added.':'Sample added. Open it to view or download.')
  setPrompt('')
  stage.current?.scrollTo?.({top:0})
 }
 const prefill=(text:string,ratio:Aspect)=>{setPrompt(text);setAspect(ratio);input.current?.focus()}
 return <section className="image-workspace" aria-label="Image workspace">
  <div ref={stage} className="image-stage">
   {onBack&&<button className="image-return" onClick={onBack}>Return to conversation</button>}
   {images.length===0?<div className="image-welcome">
    <h1>What would you like to make?</h1>
    <p>Start with a prompt, or try one of these ideas.</p>
    <div className="image-starters">{starters.map((idea,i)=><button type="button" className="image-starter" key={idea.label} onClick={()=>prefill(idea.prompt,idea.aspect)}>
     <img src={starterArtwork[i]} alt=""/><span><strong>{idea.label}</strong><small>{idea.hint}</small></span>
    </button>)}</div>
   </div>:<div className="image-library"><h1>Your images</h1><ul className="image-grid">
     {images.map((item,i)=><li key={item.id}><button ref={i===0?firstResult:undefined} className="image-card" aria-label={'View preview: '+item.prompt} onClick={event=>{lastResult.current=event.currentTarget;reuseFocus.current=false;setSelected(item)}}>
      <img src={item.url} alt="" loading={i<3?'eager':'lazy'}/>
      <span title={item.prompt}>{item.prompt}</span>
     </button></li>)}
   </ul></div>}
  </div>

  <div className="image-dock">
   <form className="image-composer" onSubmit={e=>{e.preventDefault();create()}}>
    <textarea ref={input} aria-label="Describe your image" rows={2} value={prompt} maxLength={700} placeholder="Describe the image you want to make…" onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)&&!e.nativeEvent.isComposing){e.preventDefault();create()}}}/>
    <div className="image-composer-actions">
     <label className="image-format"><ImageIcon size={15} aria-hidden/><span className="sr-only">Aspect ratio</span><select aria-label="Aspect ratio" value={aspect} onChange={e=>setAspect(e.target.value as Aspect)}>{Object.entries(formats).map(([id,o])=><option key={id} value={id}>{o.ratio} {o.title}</option>)}</select></label>
     <button type="submit" className="studio-primary image-create" disabled={!prompt.trim()}>Create preview<ArrowUp size={16} aria-hidden/></button>
    </div>
   </form>
   <p className="image-disclosure">Local samples only. No image model connected.</p>
   <p className="sr-only" role="status">{notice}</p>
  </div>
  <Dialog.Root open={Boolean(selected)} onOpenChange={open=>{if(!open)setSelected(null)}}>
   <Dialog.Portal><Dialog.Backdrop className="overlay"/><Dialog.Popup className="image-inspector" finalFocus={()=>reuseFocus.current?input.current:lastResult.current??firstResult.current}>
    <div className="insight-head"><Dialog.Title>Image preview</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close image preview"><X size={18} aria-hidden/></Dialog.Close></div>
    {selected&&<div className="image-inspector-body">
     <img src={selected.url} alt="Abstract local sample artwork"/>
     <div className="image-detail">
      <Dialog.Description>{selected.prompt}</Dialog.Description>
      <small>{formats[selected.aspect].ratio} · {formats[selected.aspect].title}</small>
      <button type="button" className="quiet-button" onClick={()=>{reuseFocus.current=true;prefill(selected.prompt,selected.aspect);setSelected(null)}}>Use prompt</button>
      <a className="studio-primary" download={'sample-'+selected.aspect+'.svg'} href={selected.url}><Download size={15} aria-hidden/>Download SVG</a>
     </div>
    </div>}
   </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
 </section>
}
