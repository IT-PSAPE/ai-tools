import {describe,expect,it,vi} from 'vitest'
import {demoEducation,demoExam,demoFunnel,demoReasons,demoProgress,educationRows,examRows,funnelRows,progressRows,reasonRows} from '@psape/domain'
import {compactResult,createAssistant,createCompatibleProvider,createLocalProvider,createMinistryTools,defineTool,fitHistory,fromResponseBody,runAgent,scoreLesson,selectGuidance,systemPrompt,toRequestBody,validateArgs,type Message,type ModelProvider,type ModelResponse} from './index'

const csv=(text:string)=>{const [head,...lines]=text.split('\n');const keys=head.split(',');return lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],v])))}
const data={exam:{rows:examRows(csv(demoExam)),source:'synthetic sample'},progress:{rows:progressRows(csv(demoProgress)),source:'synthetic sample'},
  funnel:{rows:funnelRows(csv(demoFunnel)),source:'synthetic sample'},reasons:{rows:reasonRows(csv(demoReasons)),source:'synthetic sample'},
  education:{rows:educationRows(csv(demoEducation)),source:'synthetic sample'}}
/** A provider that replays scripted responses and records what it was sent. */
function scripted(...responses:Partial<ModelResponse>[]){
  const seen:{messages:Message[];tools?:unknown[]}[]=[]
  const provider:ModelProvider={label:'test',live:true,async complete(r){seen.push({messages:[...r.messages],tools:r.tools});const next=responses.shift()??{text:'done'};return {text:'',toolCalls:[],finish:'stop',usage:{inputTokens:10,outputTokens:5},...next}}}
  return {provider,seen}
}

describe('tool plumbing',()=>{
  it('validates arguments against the schema',()=>{
    const schema={type:'object',properties:{mode:{type:'string',enum:['a','b']},n:{type:'integer',minimum:1}},required:['mode']} as const
    expect(validateArgs(schema,'{"mode":"a","n":2}').ok).toBe(true)
    expect(validateArgs(schema,'{"mode":"c"}')).toMatchObject({ok:false})
    expect(validateArgs(schema,'{"n":2}')).toMatchObject({ok:false,error:'args.mode is required'})
    expect(validateArgs(schema,'{"mode":"a","extra":1}')).toMatchObject({ok:false})
    expect(validateArgs(schema,'not json')).toMatchObject({ok:false})
  })
  it('compacts results: rounds numbers, drops empties, shortens lists and clips',()=>{
    expect(compactResult({a:1.2345,b:null,c:'',d:[],e:[1,2,3]},100,2)).toBe('{"a":1.2,"e":[1,2,"+1 more"]}')
    expect(compactResult('x'.repeat(4000),50).length).toBeLessThan(220)
  })
})

describe('agent loop',()=>{
  it('runs a tool, feeds back the compact result and returns the answer',async()=>{
    const run=vi.fn(()=>({value:12.345}))
    const tool=defineTool({label:'Lookup',spec:{name:'lookup',description:'x',parameters:{type:'object',properties:{}}},run})
    const {provider,seen}=scripted({toolCalls:[{id:'1',name:'lookup',arguments:'{}'}]},{text:'It is 12.3.'})
    const result=await runAgent({provider,system:'sys',input:'what?',tools:[tool]})
    expect(result.text).toBe('It is 12.3.')
    expect(result.steps).toMatchObject([{tool:'lookup',ok:true,cached:false}])
    expect(seen[1].messages.at(-1)).toEqual({role:'tool',toolCallId:'1',name:'lookup',content:'{"value":12.3}'})
    expect(result.usage).toMatchObject({inputTokens:20,outputTokens:10,calls:2,estimated:false})
  })
  it('caches identical calls, reports bad arguments and unknown tools back to the model',async()=>{
    const run=vi.fn(()=>'ok')
    const tool=defineTool({label:'T',spec:{name:'t',description:'',parameters:{type:'object',properties:{n:{type:'integer'}}}},run})
    const {provider,seen}=scripted(
      {toolCalls:[{id:'a',name:'t',arguments:'{"n":1}'},{id:'b',name:'t',arguments:'{"n":1}'},{id:'c',name:'t',arguments:'{"n":"x"}'},{id:'d',name:'nope',arguments:'{}'}]},
      {text:'fine'})
    const result=await runAgent({provider,system:'s',input:'q',tools:[tool]})
    expect(run).toHaveBeenCalledTimes(1)
    expect(result.steps.map(s=>[s.ok,s.cached])).toEqual([[true,false],[true,true],[false,false],[false,false]])
    expect(seen[1].messages.filter(m=>m.role==='tool').map(m=>m.content.slice(0,12))).toEqual(['ok','Same result ','Invalid argu','Unknown tool'])
  })
  it('stops calling tools after the step limit and asks for a final answer',async()=>{
    const tool=defineTool({label:'T',spec:{name:'t',description:'',parameters:{type:'object',properties:{}}},run:()=>1})
    const loop={toolCalls:[{id:'x',name:'t',arguments:'{}'}]}
    const {provider,seen}=scripted(loop,loop,{text:'final'})
    const result=await runAgent({provider,system:'s',input:'q',tools:[tool],maxSteps:2})
    expect(result.text).toBe('final')
    expect(seen[2].tools).toBeUndefined()
  })
  it('keeps recent history within budget and summarises what was dropped',()=>{
    const history:Message[]=Array.from({length:10},(_,i)=>[{role:'user' as const,content:'question '+i},{role:'assistant' as const,content:'answer '+i+' '+'x'.repeat(400)}]).flat()
    const fitted=fitHistory(history,400)
    expect(fitted[0].role).toBe('system')
    expect(fitted[0].content).toContain('question 0')
    expect(fitted[1].role).toBe('user')
    expect(fitted.length).toBeLessThan(history.length)
  })
})

describe('context',()=>{
  const guidance=Array.from({length:8},(_,i)=>({id:'g'+i,title:i===5?'Exam participation wording':'Note '+i,body:(i===5?'When participation falls, name the mode. ':'')+'y'.repeat(600),kind:'Example' as const}))
  it('inlines the most relevant guidance and defers the rest to read_guidance',()=>{
    const {inline,deferred}=selectGuidance(guidance,'why did exam participation fall?',300)
    expect(inline[0].id).toBe('g5')
    expect(deferred.length).toBe(7)
    const prompt=systemPrompt({workspace:'moed',area:'exam',guidance,query:'participation',budget:300})
    expect(prompt.text).toContain('Call read_guidance')
    expect(prompt.text.length).toBeLessThan(3000)
  })
})

describe('ministry tools',()=>{
  it('offers only the tools for the current app',()=>{
    const names=(w:'moev'|'moed',a:'lesson'|'exam'|'education')=>createMinistryTools({workspace:w,area:a,data}).map(t=>t.spec.name)
    expect(names('moed','exam')).toEqual(['exam_comparison','education_summary','draft_document'])
    expect(names('moed','education')).toEqual(names('moed','exam'))
    expect(names('moev','lesson')).toEqual(['progression_summary','loss_reasons','lesson_checklist','draft_document'])
    // With no source for reasons, chat isn't offered them.
    expect(createMinistryTools({workspace:'moev',area:'lesson',data:{progress:data.progress}}).map(t=>t.spec.name)).toEqual(['progression_summary','lesson_checklist','draft_document'])
  })
  it('answers every built-in prompt offline, without talking about setup',async()=>{
    const assistant=createAssistant({model:createLocalProvider(),data:()=>data,guidance:()=>[]})
    const ask=(workspace:'moev'|'moed',area:'lesson'|'exam'|'education',instruction:string)=>assistant.draft({workspace,area,task:'chat',instruction,context:''})
    const cases:[ 'moev'|'moed','lesson'|'exam'|'education',string,string][]=[
      ['moev','lesson','What are the main reasons fruit didn’t progress, and which group is most affected?','loss_reasons'],
      ['moev','lesson','Summarise EV progression for each group and the whole church.','progression_summary'],
      ['moev','lesson','What makes a strong BB lesson response? Give me a short checklist.','lesson_checklist'],
      ['moev','lesson','Using the BB checklist, give the teacher short, kind feedback on this lesson response and one next step:\n\nToday we aimed to understand grace. Sam explained grace in his own words. We will meet Thursday.','lesson_checklist'],
      ['moed','exam','Compare this week’s exam participation and scores with last week, including in-person and online, and suggest next actions.','exam_comparison'],
      ['moed','exam','How is attendance this week?','education_summary'],
      ['moed','education','How are attendance and assignment submission trending?','education_summary'],
      ['moed','exam','Write a weekly exam report document I can share with the team.','exam_comparison'],
    ]
    for(const [w,a,q,tool] of cases){
      const reply=await ask(w,a,q)
      expect(reply.steps?.[0].tool,q).toBe(tool)
      expect(reply.text).not.toMatch(/model|offline|demo|connect/i)
      // Figures come back as sentences, never as raw data.
      expect(reply.text,q).not.toMatch(/[{}"]/)
    }
    expect((await ask('moed','exam',cases[4][2])).text).toMatch(/Next: /)
    expect((await ask('moev','lesson',cases[1][2])).text).toMatch(/Group A: 8 of 12 progressed \(66\.7%\)/)
    const doc=await ask('moed','exam','Write a weekly exam report document I can share with the team.')
    expect(doc.artifacts?.[0]).toMatchObject({kind:'document'})
    const fb=await ask('moev','lesson',cases[3][2])
    expect(fb.text).toContain('Sam explained grace in his own words.')
    const other=await ask('moed','exam','Tell me a joke')
    expect(other.text).toMatch(/^I can help with/)
  })
  it('returns small, finished figures rather than rows',async()=>{
    const [exam]=createMinistryTools({workspace:'moed',area:'exam',data})
    const text=compactResult(await exam.run({},{emit:()=>{}}))
    expect(text.length).toBeLessThan(1600)
    expect(text).toContain('"participationChangePp":10')
  })
  it('runs end to end offline through the harness, including a document',async()=>{
    const assistant=createAssistant({model:createLocalProvider(),data:()=>data,guidance:()=>[]})
    const reply=await assistant.draft({workspace:'moev',area:'lesson',task:'chat',instruction:'Why didn’t fruit progress?',context:''})
    expect(reply.steps?.[0].tool).toBe('loss_reasons')
    expect(reply.text).toContain('Lost contact: 5 (50%)')
    expect(reply.provider).toBe('local-preview')
    const tools=createMinistryTools({workspace:'moed',area:'exam',data})
    const {provider}=scripted({toolCalls:[{id:'d',name:'draft_document',arguments:JSON.stringify({title:'Weekly report',sections:[{heading:'Summary',body:'Up 10 pts.'}]})}]},{text:'Ready.'})
    const result=await runAgent({provider,system:'s',input:'Write the weekly report',tools})
    expect(result.artifacts).toEqual([{kind:'document',title:'Weekly report',sections:[{heading:'Summary',body:'Up 10 pts.'}]}])
  })
})

describe('lesson scoring',()=>{
  const lesson='Today we aimed to understand grace. Sam explained grace in his own words. We will meet Thursday to read chapter 2.'
  it('verifies each quote against the response and does the arithmetic in code',async()=>{
    const {provider}=scripted({text:JSON.stringify({criteria:[
      {id:'objective',level:2,evidence:'we aimed to understand grace',reason:'Clear aim.'},
      {id:'understanding',level:2,evidence:'Sam fully mastered the topic',reason:'Invented.'},
      {id:'next-step',level:1,evidence:'meet Thursday to read chapter 2',reason:'Has a follow-up.'}]})})
    const result=await scoreLesson({provider,lesson})
    expect(result.criteria.map(c=>[c.level,c.evidenceFound])).toEqual([[2,true],[0,false],[1,true]])
    expect(result.score).toBe(45)
    expect(result.needsReview).toBe(true)
  })
  it('retries once when the reply is not JSON',async()=>{
    const {provider,seen}=scripted({text:'Sure! Here you go'},{text:'```json\n{"criteria":[]}\n```'})
    const result=await scoreLesson({provider,lesson})
    expect(seen).toHaveLength(2)
    expect(result.score).toBe(0)
  })
})

describe('OpenAI-compatible adapter',()=>{
  it('maps messages, tools and usage to and from the wire format',async()=>{
    const fetch=vi.fn(async(_url:string|URL|Request,init?:RequestInit)=>{
      const body=JSON.parse(String(init?.body))
      expect(body.tools[0].function.name).toBe('t')
      expect(body.messages[2]).toEqual({role:'tool',tool_call_id:'1',content:'r'})
      return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:'hi'}}],usage:{prompt_tokens:7,completion_tokens:2}}))
    })
    const provider=createCompatibleProvider({baseUrl:'https://example.test/v1/',model:'m',apiKey:'k',fetch:fetch as typeof globalThis.fetch})
    const r=await provider.complete({messages:[{role:'user',content:'q'},{role:'assistant',content:'',toolCalls:[{id:'1',name:'t',arguments:'{}'}]},{role:'tool',toolCallId:'1',name:'t',content:'r'}],
      tools:[{name:'t',description:'d',parameters:{type:'object',properties:{}}}]})
    expect(fetch.mock.calls[0][0]).toBe('https://example.test/v1/chat/completions')
    expect((fetch.mock.calls[0][1]?.headers as Record<string,string>).authorization).toBe('Bearer k')
    expect(r).toEqual({text:'hi',toolCalls:[],usage:{inputTokens:7,outputTokens:2},finish:'stop'})
  })
  it('reads tool calls and requests JSON when asked',()=>{
    expect(toRequestBody('m',{messages:[],json:true,maxOutputTokens:5})).toEqual({model:'m',messages:[],max_tokens:5,response_format:{type:'json_object'}})
    expect(fromResponseBody({choices:[{message:{content:null,tool_calls:[{id:'z',function:{name:'f',arguments:'{"a":1}'}}]}}]}).toolCalls).toEqual([{id:'z',name:'f',arguments:'{"a":1}'}])
  })
})
