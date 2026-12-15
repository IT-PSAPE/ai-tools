import type {ReactNode} from 'react'

/** Turn **bold** runs into <strong>; everything else stays plain text. */
function inline(text:string):ReactNode[]{
 return text.split(/(\*\*[^*\n]+\*\*)/g).filter(Boolean).map((part,i)=>/^\*\*[^*]+\*\*$/.test(part)?<strong key={i}>{part.slice(2,-2)}</strong>:part)
}
/** Render plain model text as headings, paragraphs and bullet or numbered lists. No HTML is ever injected. */
export function RichText({text}:{text:string}){
 const blocks:ReactNode[]=[]
 let list:{ordered:boolean;items:string[]}|null=null
 let para:string[]=[]
 const flushPara=()=>{if(para.length){blocks.push(<p key={blocks.length}>{inline(para.join('\n'))}</p>);para=[]}}
 const flushList=()=>{if(list){const items=list.items.map((t,i)=><li key={i}>{inline(t)}</li>);blocks.push(list.ordered?<ol key={blocks.length}>{items}</ol>:<ul key={blocks.length}>{items}</ul>);list=null}}
 for(const raw of text.split('\n')){
  const line=raw.trimEnd()
  const heading=/^\s*#{1,4}\s+(.*)$/.exec(line)
  if(heading){flushPara();flushList();blocks.push(<h3 key={blocks.length}>{inline(heading[1].replace(/\*\*/g,''))}</h3>);continue}
  const bullet=/^\s*[-•*]\s+(.*)$/.exec(line),number=/^\s*\d+[.)]\s+(.*)$/.exec(line)
  if(bullet||number){
   flushPara()
   const ordered=!!number
   if(list&&list.ordered!==ordered)flushList()
   list??={ordered,items:[]}
   list.items.push((bullet??number)![1])
  }else if(!line.trim()){flushPara();flushList()}
  else{flushList();para.push(line)}
 }
 flushPara();flushList()
 return <div className="rich-text">{blocks}</div>
}
