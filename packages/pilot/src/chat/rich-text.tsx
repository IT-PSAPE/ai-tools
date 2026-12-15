import type {ReactNode} from 'react'

/** Render plain model text as paragraphs and bullet or numbered lists. No HTML is ever injected. */
export function RichText({text}:{text:string}){
 const blocks:ReactNode[]=[]
 let list:{ordered:boolean;items:string[]}|null=null
 let para:string[]=[]
 const flushPara=()=>{if(para.length){blocks.push(<p key={blocks.length}>{para.join('\n')}</p>);para=[]}}
 const flushList=()=>{if(list){const items=list.items.map((t,i)=><li key={i}>{t}</li>);blocks.push(list.ordered?<ol key={blocks.length}>{items}</ol>:<ul key={blocks.length}>{items}</ul>);list=null}}
 for(const raw of text.split('\n')){
  const line=raw.trimEnd()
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
