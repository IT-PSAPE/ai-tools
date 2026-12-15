import {clip,estimateTokens} from './tokens'

export type GuidanceItem={id:string;title:string;body:string;kind:'Instruction'|'Rubric'|'Example'}
const words=(s:string)=>new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g)??[])
/** Lexical relevance: share of query words that appear in the item. Instructions always rank first. */
export function rankGuidance(items:GuidanceItem[],query:string){
  const q=words(query)
  const score=(item:GuidanceItem)=>{
    const w=words(item.title+' '+item.body)
    const hits=[...q].filter(x=>w.has(x)).length
    return (item.kind==='Instruction'?10:0)+(q.size?hits/q.size:0)
  }
  return [...items].sort((a,b)=>score(b)-score(a))
}
/** The approved example or rubric note that clearly matches a question (most of its words), if any. Offline chat uses it to reuse an approved answer. */
export function matchGuidance(items:GuidanceItem[],query:string):GuidanceItem|undefined{
  const q=words(query)
  if(q.size<2)return undefined
  const scored=items.filter(i=>i.kind!=='Instruction').map(item=>{
    const w=words(item.title+' '+item.body),hits=[...q].filter(x=>w.has(x)).length
    return {item,hits,share:hits/q.size}
  }).filter(x=>x.hits>=2&&x.share>=.5).sort((a,b)=>b.share-a.share)
  return scored[0]?.item
}
/**
 * Progressive disclosure for approved memory: inline the most relevant items in full until the
 * budget runs out, then list only the titles and ids of the rest. The model can fetch any of those
 * with the read_guidance tool, so nothing is lost but unused guidance costs a few tokens, not hundreds.
 */
export function selectGuidance(items:GuidanceItem[],query:string,budget=900){
  const inline:GuidanceItem[]=[],deferred:GuidanceItem[]=[]
  let used=0
  for(const item of rankGuidance(items,query)){
    const cost=estimateTokens(item.title+item.body)+8
    if(used+cost<=budget){inline.push(item);used+=cost}else deferred.push(item)
  }
  return {inline,deferred}
}

const personas={
  moev:'You are the MoEV ministry assistant. You help evangelism (EV) leads track progression of fruit through stages, understand why fruit did not progress, and review BB lesson responses against the BB checklist.',
  moed:'You are the MOED ministry assistant. You help education leads understand exam participation and scores (physical and online), attendance and assignment submission, and plan next actions.',
}
const areas={lesson:'Lessons and EV progression',exam:'Exams',education:'Education (attendance and assignments)'}
const rules=[
  'Use the tools for every figure. Never estimate, invent or recalculate numbers yourself; quote the tool result.',
  'If no tool covers the question, say so plainly instead of guessing.',
  'Call the fewest tools you need. Do not call the same tool twice with the same arguments.',
  'Keep answers short and plain. Lead with the answer, then at most a few bullet points.',
  'Anything that will be shared (a report, a score, an action plan) is a draft that a ministry lead must review. Say so once.',
  'Use only de-identified, aggregate information. Do not ask for or repeat personal details about members.',
  'When you write a document the user asked for, call draft_document so they can download it.',
]
export function systemPrompt({workspace,area,guidance=[],query='',budget=900}:{workspace:'moev'|'moed';area:'lesson'|'exam'|'education';guidance?:GuidanceItem[];query?:string;budget?:number}){
  const {inline,deferred}=selectGuidance(guidance,query,budget)
  const parts=[personas[workspace],'Current area: '+areas[area]+'.','Rules:\n- '+rules.join('\n- ')]
  if(inline.length)parts.push('Approved ministry guidance (follow it):\n'+inline.map(g=>`[${g.kind}] ${g.title}: ${clip(g.body,400)}`).join('\n'))
  if(deferred.length)parts.push('More approved guidance is available. Call read_guidance with an id if one looks relevant:\n'+deferred.map(g=>`${g.id}: ${g.title} (${g.kind})`).join('\n'))
  return {text:parts.join('\n\n'),used:inline.map(g=>g.title),available:deferred.map(g=>g.title)}
}
