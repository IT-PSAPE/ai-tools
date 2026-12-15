import {useEffect,useState} from 'react'
import {Download,ImageIcon} from '@psape/ui'

export type Aspect='square'|'portrait'|'wide'
export type ImageTrial={id:string;prompt:string;aspect:Aspect;url:string}
const options={square:{title:'Square',w:900,h:900},portrait:{title:'Portrait',w:800,h:1000},wide:{title:'Landscape',w:1200,h:760}}
const samples=[
 {label:'Weekly announcement',prompt:'An abstract editorial background for a weekly ministry announcement, with paper cutout shapes.'},
 {label:'Lesson illustration',prompt:'An abstract lesson illustration with layered hills and a rising sun, without text.'},
 {label:'Group invitation',prompt:'A quiet invitation background in terracotta and pale peach, without text.'}
]
const colours=[['#192f2c','#c0d1a4','#f2d682','#517867'],['#12243b','#e1c67c','#f6e4b9','#548798'],['#4b2621','#e4ad8a','#f6d6a1','#bc6d53']]
function preview(prompt:string,aspect:Aspect,id:string):ImageTrial{
 const {w,h}=options[aspect]
 const style=samples.findIndex(s=>s.prompt===prompt)
 const [base,front,sun,mid]=colours[style<0?Array.from(prompt).reduce((n,c)=>n+c.codePointAt(0)!,0)%colours.length:style]
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 900 900" preserveAspectRatio="xMidYMid slice"><defs><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".66" numOctaves="3" stitchTiles="stitch"/></filter></defs><rect width="900" height="900" fill="${base}"/><circle cx="615" cy="329" r="145" fill="${sun}"/><path d="M-60 760 Q120 360 390 570 T990 420 L990 940H-60Z" fill="${mid}"/><path d="M-30 610 Q240 510 450 704 T960 570 L960 940H-30Z" fill="${front}"/><rect width="900" height="900" filter="url(#grain)" opacity=".13" style="mix-blend-mode:soft-light"/></svg>`
 return {id,prompt,aspect,url:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)}
}
export function ImageStudio({images,onAdd,onBack}:{images:ImageTrial[];onAdd:(value:ImageTrial)=>void;onBack?:()=>void}){
 const [prompt,setPrompt]=useState('')
 const [aspect,setAspect]=useState<Aspect>('portrait')
 const [active,setActive]=useState<ImageTrial|undefined>(images[0])
 const [generating,setGenerating]=useState(false)
 useEffect(()=>{if(!generating)return;const timer=setTimeout(()=>{const item=preview(prompt.trim(),aspect,crypto.randomUUID());onAdd(item);setActive(item);setGenerating(false)},350);return()=>clearTimeout(timer)},[generating]) // prompt and aspect are held while creating
 return <section className="image-studio">
  <header className="studio-head"><h1>Images</h1></header>
  <div className="studio-body">
   <form className="studio-controls" onSubmit={e=>{e.preventDefault();if(prompt.trim()&&!generating)setGenerating(true)}}>
    <label htmlFor="image-prompt">Describe your image</label>
    <textarea id="image-prompt" rows={5} value={prompt} onChange={e=>setPrompt(e.target.value)} disabled={generating} maxLength={700} placeholder="What would you like to create?"/>
    <div className="starter-list" aria-label="Example prompts">{samples.map(s=><button type="button" key={s.label} disabled={generating} onClick={()=>setPrompt(s.prompt)}>{s.label}</button>)}</div>
    <label className="studio-format">Format<select value={aspect} disabled={generating} onChange={e=>setAspect(e.target.value as Aspect)}>{Object.entries(options).map(([id,o])=><option key={id} value={id}>{o.title}</option>)}</select></label>
    <button type="submit" className="studio-primary" disabled={!prompt.trim()||generating}>{generating?'Preparing preview…':'Create preview'}</button>
    <p className="studio-note">Uses local sample artwork. No image model is connected.</p>
   </form>
   <div className="studio-result" aria-busy={generating}>
    {active?<><div className="studio-art"><img src={active.url} alt="Local abstract sample artwork for the chosen format"/></div><div className="studio-result-actions"><span>Sample preview</span><div><button onClick={()=>{setPrompt(active.prompt);setAspect(active.aspect)}}>Reuse prompt</button><a download="psape-sample-preview.svg" href={active.url}><Download size={15} aria-hidden/> Download SVG</a></div></div></>:
      <div className="studio-empty"><ImageIcon size={24} strokeWidth={1.5} aria-hidden/><p aria-live="polite">{generating?'Preparing preview…':'Your preview will appear here.'}</p></div>}
   </div>
  </div>
  {images.length>1&&<nav className="studio-history" aria-label="Recent previews"><h2>Recent previews</h2>{images.map(i=><button key={i.id} aria-label={i.prompt} title={i.prompt} aria-pressed={active?.id===i.id} onClick={()=>setActive(i)}><img src={i.url} alt=""/></button>)}</nav>}
  {onBack&&<button className="text-action" onClick={onBack}>Return to conversation</button>}
 </section>
}
