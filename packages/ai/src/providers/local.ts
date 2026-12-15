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
const pct=(v:number|null|undefined)=>v==null?'no figure':Math.round(v*10)/10+'%'
function describe(name:string,raw:string):string{
  let data:Record<string,unknown>
  try{data=JSON.parse(raw)}catch{return raw}
  if(data.available===false&&typeof data.note==='string')return '- '+data.note
  const obs=data.observations
  if(Array.isArray(obs)&&obs.length)return [...obs.map(o=>'- '+o),...(name==='exam_comparison'?examNext(data):[])].join('\n')
  if(name==='loss_reasons'&&Array.isArray(data.byReason))return (data.byReason as {label:string;count:number;share:number}[]).slice(0,3).map(r=>`- ${r.label}: ${r.count} (${r.share}%)`).join('\n')
  if(name==='lesson_checklist'){
    const crit=data.criteria as {label:string;level:number;quote:string}[]|undefined
    if(crit)return crit.map(c=>`- **${c.label}:** ${levelName[c.level]}${c.quote?` (“${c.quote}”)`:''}`).join('\n')+(data.suggestedScore!=null?`\n\nSuggested score: ${data.suggestedScore} out of 100.`:'')+(typeof data.note==='string'&&data.note?`\n\nFeedback for the teacher:\n${data.note}`:'')
    return (data.checklist as {label:string;weight:number;lookFor:string}[]).map(c=>`- **${c.label}** (${c.weight}%): ${c.lookFor}`).join('\n')
  }
  if(name==='progression_summary'){
    const rows=(data.progression as {rows?:{group:string;entered:number;progressed:number;rate:number|null}[]}|undefined)?.rows??[]
    if(!rows.length)return '- No progression figures have been entered yet.'
    const all=rows.find(r=>r.group==='All imported groups'),groups=rows.filter(r=>r!==all)
    const lines=groups.map(r=>`- ${r.group}: ${r.progressed} of ${r.entered} progressed (${pct(r.rate)}).`)
    if(all)lines.push(`- All groups: ${all.progressed} of ${all.entered} progressed (${pct(all.rate)}).`)
    const ranked=groups.filter(r=>r.rate!==null).sort((a,b)=>a.rate!-b.rate!)
    if(ranked.length>1&&ranked[0].rate!==ranked.at(-1)!.rate)lines.push(`- Next: ask the ${ranked[0].group} leader what is holding people back, since it has the lowest rate.`)
    return lines.join('\n')
  }
  if(name==='education_summary'){
    const weeks=(data.weeks as {week:string;attendance:number|null;submission:number|null;cohorts:{cohort:string;attendance:number|null;submission:number|null}[]}[]|undefined)??[]
    const now=weeks.at(-1)
    if(!now)return '- No attendance or assignment figures have been entered yet.'
    const moved=(v:unknown)=>typeof v==='number'?(v===0?', unchanged from the week before':`, ${v>0?'up':'down'} ${Math.abs(v).toFixed(1)} points on the week before`):''
    const lines=[`- Week of ${now.week}: attendance ${pct(now.attendance)}${moved(data.attendanceChange)}.`,`- Assignments submitted: ${pct(now.submission)}${moved(data.submissionChange)}.`]
    const low=[...now.cohorts].filter(c=>c.attendance!==null).sort((a,b)=>a.attendance!-b.attendance!)[0]
    if(low&&now.cohorts.length>1)lines.push(`- ${low.cohort} had the lowest attendance (${pct(low.attendance)}). Next: check in with that class's teacher.`)
    return lines.join('\n')
  }
  if(name==='exam_comparison')return '- The exam figures couldn’t be read. Check the workbook entries.'
  // Any other result is summarised in words, never shown as raw data.
  return '- The figures were checked, but there was nothing to summarise.'
}
/** One next step from the exam figures: the weaker mode first, then the score, then a missing mode. */
function examNext(data:Record<string,unknown>):string[]{
  const modes=(data.modes as {mode:string;rate:number|null;average:number|null}[]|undefined)??[]
  const [a,b]=modes,name=(m:string)=>m==='online'?'online':'in-person'
  if(data.complete===false)return ['- Next: enter both participation modes for the latest two weeks so they can be compared.']
  if(a?.rate!=null&&b?.rate!=null&&Math.abs(a.rate-b.rate)>=5){const lag=a.rate<b.rate?a:b;return [`- Next: follow up with ${name(lag.mode)} learners who didn’t take part this week.`]}
  if(typeof data.averageChange==='number'&&data.averageChange<0)return ['- Next: go over the questions most learners missed before the next exam.']
  return ['- Next: keep the same approach and check the figures again next week.']
}
/** The lesson text in a question: after a blank line, or after the first colon when it's all on one line. */
const lessonFrom=(q:string)=>{
  const i=q.indexOf('\n\n');if(i>=0)return q.slice(i+2).trim()
  const c=q.indexOf(':');const rest=c>=0?q.slice(c+1).trim():''
  return rest.split(/\s+/).length>=6?rest:''
}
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
