import type {Message,ModelProvider,ModelResponse,ToolSpec} from '../types'

/**
 * Offline, rule-based stand-in for a model. It picks the most relevant tool by keyword, runs it
 * through the real harness, and turns the result into a short reply. When the question asks for a
 * document it also drafts one from those figures. It exists so the whole flow (tools, budgets,
 * memory, documents) works and can be tested without a key or any spend. Replies never talk about
 * setup: whether a model is connected is shown in Settings only.
 */
const keywords:Record<string,string[]>={
  exam_comparison:['exam','exams','participation','score','scores','average','online','physical','in-person','compare','observation','observations','action','actions'],
  education_summary:['attendance','attended','assignment','assignments','submission','submissions','submitted','class','classes','education'],
  progression_summary:['progression','progress','conversion','convert','group','groups','church','dashboard','funnel','stage','retention','success'],
  loss_reasons:['why','reason','reasons','lost','drop','didn','qualitative','fruit'],
  lesson_checklist:['lesson','checklist','rubric','criteria','feedback','teacher','response','strong'],
  read_guidance:[],draft_document:[],
}
const wantsDocument=['document','report','word','docx','letter','write-up','update']
const topics:Record<string,string>={exam_comparison:'exam participation and scores',education_summary:'attendance and assignments',
  progression_summary:'progression by group',loss_reasons:'why fruit didn’t progress',lesson_checklist:'BB lesson feedback'}
const tokens=(s:string)=>s.toLowerCase().match(/[a-z-]{3,}/g)??[]
export function pickTool(text:string,tools:ToolSpec[]):ToolSpec|undefined{
  const words=new Set(tokens(text))
  const scored=tools.filter(t=>t.name!=='draft_document'&&t.name!=='read_guidance').map(t=>({t,score:(keywords[t.name]??tokens(t.description)).filter(k=>words.has(k)).length}))
  const best=scored.sort((a,b)=>b.score-a.score)[0]
  return best&&best.score>0?best.t:undefined
}
const levelName=['not shown','partly shown','clearly shown']
function describe(name:string,raw:string):string{
  let data:Record<string,unknown>
  try{data=JSON.parse(raw)}catch{return raw}
  if(data.available===false&&typeof data.note==='string')return '- '+data.note
  const obs=data.observations
  if(Array.isArray(obs)&&obs.length)return obs.map(o=>'- '+o).join('\n')
  if(name==='loss_reasons'&&Array.isArray(data.byReason))return (data.byReason as {label:string;count:number;share:number}[]).slice(0,3).map(r=>`- ${r.label}: ${r.count} (${r.share}%)`).join('\n')
  if(name==='lesson_checklist'){
    const crit=data.criteria as {label:string;level:number;quote:string}[]|undefined
    if(crit)return crit.map(c=>`- **${c.label}:** ${levelName[c.level]}${c.quote?` (“${c.quote}”)`:''}`).join('\n')+(data.suggestedScore!=null?`\n\nSuggested score: ${data.suggestedScore} out of 100.`:'')
    return (data.checklist as {label:string;weight:number;lookFor:string}[]).map(c=>`- **${c.label}** (${c.weight}%): ${c.lookFor}`).join('\n')
  }
  return '- '+raw.slice(0,400)
}
const lessonFrom=(q:string)=>{const i=q.indexOf('\n\n');return i>=0?q.slice(i+2).trim():''}
const close='Check this with your ministry lead before you share it.'
export function createLocalProvider():ModelProvider{
  return {label:'Offline demo',live:false,async complete({messages,tools=[],json}):Promise<ModelResponse>{
    const last=messages.at(-1) as Message
    if(json)return {text:'{}',toolCalls:[],finish:'stop'}
    const question=[...messages].reverse().find((m):m is Extract<Message,{role:'user'}>=>m.role==='user')?.content??''
    const asksDocument=tokens(question).some(w=>wantsDocument.includes(w))&&tools.some(t=>t.name==='draft_document')
    if(last.role==='tool'){
      const results=messages.filter((m):m is Extract<Message,{role:'tool'}>=>m.role==='tool')
      if(results.some(r=>r.name==='draft_document'))return {text:'Your draft is ready to download below. '+close,toolCalls:[],finish:'stop'}
      const sections=results.map(r=>({heading:topics[r.name]?topics[r.name][0].toUpperCase()+topics[r.name].slice(1):'Summary',body:describe(r.name,r.content).replace(/\*\*/g,'')}))
      if(asksDocument)return {text:'',finish:'tool_calls',toolCalls:[{id:'local_draft_document',name:'draft_document',
        arguments:JSON.stringify({title:sections.length===1?sections[0].heading+' update':'Weekly update',sections:[...sections,{heading:'Next steps',body:'Agree the actions above with the team and check the figures again next week.'}]})}]}
      const lead=results[0]?.name==='lesson_checklist'?(JSON.parse(results[0].content).criteria?'Here is how the response meets the BB checklist:':'A strong BB lesson response covers each item on the checklist:'):'Here is what the current figures show:'
      return {text:lead+'\n'+results.map(r=>describe(r.name,r.content)).join('\n')+'\n\n'+close,toolCalls:[],finish:'stop'}
    }
    const tool=pickTool(question,tools)
    if(tool){
      const lesson=tool.name==='lesson_checklist'?lessonFrom(question):''
      return {text:'',toolCalls:[{id:'local_'+tool.name,name:tool.name,arguments:JSON.stringify(lesson?{lesson:lesson.slice(0,4000)}:{})}],finish:'tool_calls'}
    }
    const can=tools.map(t=>topics[t.name]).filter(Boolean)
    return {text:can.length?'I can help with '+(can.length>1?can.slice(0,-1).join(', ')+' and '+can.at(-1):can[0])+'. Try asking about one of those.':'I can help you outline a draft. '+close,toolCalls:[],finish:'stop'}
  }}
}
