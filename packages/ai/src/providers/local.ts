import type {Message,ModelProvider,ModelResponse,ToolSpec} from '../types'

/**
 * Offline, rule-based stand-in for a model. It picks the most relevant tool by keyword, runs it
 * through the real harness, and turns the result into a short reply. It exists so the whole flow
 * (tools, budgets, memory, documents) can be demonstrated and tested without a key or any spend.
 */
const keywords:Record<string,string[]>={
  exam_comparison:['exam','participation','score','scores','average','week','online','physical','in-person','compare','observation','observations','action','plan'],
  education_summary:['attendance','attended','assignment','assignments','submission','submitted','class','education'],
  progression_summary:['progression','progress','conversion','convert','group','groups','church','dashboard','funnel','stage','retention','success'],
  loss_reasons:['why','reason','reasons','lost','drop','didn','qualitative','fruit'],
  read_guidance:[],draft_document:['document','report','word','docx','letter','write-up'],
}
const tokens=(s:string)=>s.toLowerCase().match(/[a-z-]{3,}/g)??[]
export function pickTool(text:string,tools:ToolSpec[]):ToolSpec|undefined{
  const words=new Set(tokens(text))
  const scored=tools.filter(t=>t.name!=='draft_document'&&t.name!=='read_guidance').map(t=>({t,score:(keywords[t.name]??tokens(t.description)).filter(k=>words.has(k)).length}))
  const best=scored.sort((a,b)=>b.score-a.score)[0]
  return best&&best.score>0?best.t:undefined
}
function describe(name:string,raw:string):string{
  let data:Record<string,unknown>
  try{data=JSON.parse(raw)}catch{return raw}
  const obs=data.observations
  if(Array.isArray(obs)&&obs.length)return obs.map(o=>'- '+o).join('\n')
  if(name==='loss_reasons'&&Array.isArray(data.byReason))return (data.byReason as {label:string;count:number;share:number}[]).slice(0,3).map(r=>`- ${r.label}: ${r.count} (${r.share}%)`).join('\n')
  return '- '+raw.slice(0,400)
}
export function createLocalProvider():ModelProvider{
  return {label:'Offline demo',live:false,async complete({messages,tools=[],json}):Promise<ModelResponse>{
    const last=messages.at(-1) as Message
    if(json)return {text:'{}',toolCalls:[],finish:'stop'}
    if(last.role==='tool'){
      const results=messages.filter((m):m is Extract<Message,{role:'tool'}>=>m.role==='tool')
      const body=results.map(r=>describe(r.name,r.content)).join('\n')
      return {text:'Here is what the current figures show:\n'+body+'\n\nThis is an offline demo reply built from the tool result. Connect a model for a written explanation and next steps. A ministry lead should review anything you share.',toolCalls:[],finish:'stop'}
    }
    const question=last.role==='user'?last.content:''
    const tool=pickTool(question,tools)
    if(tool)return {text:'',toolCalls:[{id:'local_'+tool.name,name:tool.name,arguments:'{}'}],finish:'tool_calls'}
    return {text:'Offline demo: no AI model is connected, so I can only answer questions that a tool covers, such as exam participation, attendance, progression or why fruit didn’t progress. Check any draft against your ministry’s approved guidance.',toolCalls:[],finish:'stop'}
  }}
}
