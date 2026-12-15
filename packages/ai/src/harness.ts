import {compactResult,validateArgs,type AnyTool,type Artifact} from './tools'
import {clip,estimateTokens,messageTokens,totalTokens} from './tokens'
import type {Message,ModelProvider,Usage} from './types'

export type Budget={
  /** Tokens allowed for earlier conversation (the system prompt and new message always go in). */
  history:number
  /** Cap on each model reply. */
  output:number
  /** Default cap on each tool result fed back to the model. */
  toolResult:number
}
export const defaultBudget:Budget={history:2500,output:700,toolResult:600}
export type ToolStep={tool:string;label:string;args:Record<string,unknown>;ok:boolean;cached:boolean;resultTokens:number;error?:string}
export type AgentResult={
  text:string;steps:ToolStep[];artifacts:Artifact[]
  usage:Usage&{estimated:boolean;calls:number}
  stopped:'done'|'max-steps'
}
export type AgentOptions={
  provider:ModelProvider;system:string;input:string;history?:Message[];tools?:AnyTool[]
  maxSteps?:number;maxToolCallsPerStep?:number;budget?:Partial<Budget>;signal?:AbortSignal
  onStep?:(step:ToolStep)=>void
}

/**
 * Keep the newest turns that fit the budget. Older turns are replaced by one short line listing
 * what was asked, so the model keeps the thread of the conversation without paying for every reply.
 */
export function fitHistory(history:Message[],budget:number):Message[]{
  const kept:Message[]=[];let used=0
  for(let i=history.length-1;i>=0;i--){
    const cost=messageTokens(history[i])
    if(used+cost>budget)break
    kept.unshift(history[i]);used+=cost
  }
  // Never start on a reply or a tool result whose question was dropped.
  while(kept.length&&kept[0].role!=='user')kept.shift()
  const dropped=history.slice(0,history.length-kept.length).filter(m=>m.role==='user')
  if(!dropped.length)return kept
  const note='Earlier in this chat the user asked: '+dropped.map(m=>'"'+clip(m.content,20)+'"').join('; ')
  return [{role:'system',content:clip(note,150)},...kept]
}

/**
 * The agent loop: ask the model, run any tools it calls (validated, cached, capped), feed the
 * compact results back, and stop when it answers or the step limit is reached.
 */
export async function runAgent(o:AgentOptions):Promise<AgentResult>{
  const budget={...defaultBudget,...o.budget}
  const tools=new Map((o.tools??[]).map(t=>[t.spec.name,t]))
  const specs=[...tools.values()].map(t=>t.spec)
  const messages:Message[]=[{role:'system',content:o.system},...fitHistory(o.history??[],budget.history),{role:'user',content:o.input}]
  const steps:ToolStep[]=[],artifacts:Artifact[]=[],cache=new Map<string,string>()
  const usage={inputTokens:0,outputTokens:0,estimated:false,calls:0}
  const maxSteps=o.maxSteps??4
  for(let step=0;;step++){
    const last=step>=maxSteps
    const response=await o.provider.complete({messages,tools:last||!specs.length?undefined:specs,maxOutputTokens:budget.output,signal:o.signal})
    usage.calls++
    if(response.usage){usage.inputTokens+=response.usage.inputTokens;usage.outputTokens+=response.usage.outputTokens}
    else{usage.estimated=true;usage.inputTokens+=totalTokens(messages);usage.outputTokens+=estimateTokens(response.text)}
    if(!response.toolCalls.length||last)return {text:response.text.trim()||'I couldn’t produce an answer. Please try rephrasing.',steps,artifacts,usage,stopped:last&&response.toolCalls.length?'max-steps':'done'}
    const calls=response.toolCalls.slice(0,o.maxToolCallsPerStep??4)
    messages.push({role:'assistant',content:response.text,toolCalls:calls})
    for(const call of calls){
      const tool=tools.get(call.name)
      const key=call.name+':'+call.arguments.trim()
      let content:string,record:ToolStep
      if(!tool){
        content=`Unknown tool "${call.name}". Available: ${[...tools.keys()].join(', ')}.`
        record={tool:call.name,label:call.name,args:{},ok:false,cached:false,resultTokens:0,error:'unknown tool'}
      }else if(cache.has(key)){
        content='Same result as the earlier identical call: '+cache.get(key)
        record={tool:call.name,label:tool.label,args:{},ok:true,cached:true,resultTokens:estimateTokens(content)}
      }else{
        const args=validateArgs(tool.spec.parameters,call.arguments)
        if(!args.ok){
          content='Invalid arguments: '+args.error+'. Fix them and try again.'
          record={tool:call.name,label:tool.label,args:{},ok:false,cached:false,resultTokens:0,error:args.error}
        }else{
          try{
            const value=await tool.run(args.value,{signal:o.signal,emit:a=>artifacts.push(a)})
            content=compactResult(value,tool.maxResultTokens??budget.toolResult)
            cache.set(key,content)
            record={tool:call.name,label:tool.label,args:args.value,ok:true,cached:false,resultTokens:estimateTokens(content)}
          }catch(e){
            const error=e instanceof Error?e.message:'Tool failed.'
            content='The tool failed: '+error
            record={tool:call.name,label:tool.label,args:args.value,ok:false,cached:false,resultTokens:0,error}
          }
        }
      }
      messages.push({role:'tool',toolCallId:call.id,name:call.name,content})
      steps.push(record);o.onStep?.(record)
    }
  }
}

/** Ask for one JSON object (used for structured work such as rubric scoring). */
export async function completeJson<T>(provider:ModelProvider,messages:Message[],parse:(value:unknown)=>T,{maxOutputTokens=700,signal}:{maxOutputTokens?:number;signal?:AbortSignal}={}):Promise<{value:T;usage?:Usage}>{
  let attempt=messages
  for(let tries=0;tries<2;tries++){
    const r=await provider.complete({messages:attempt,json:true,maxOutputTokens,signal,temperature:0})
    const body=r.text.replace(/^```(?:json)?\s*|\s*```$/g,'').trim()
    try{return {value:parse(JSON.parse(body)),usage:r.usage}}
    catch(e){attempt=[...messages,{role:'assistant',content:r.text},{role:'user',content:'That was not valid. '+(e instanceof Error?e.message:'')+' Reply with the JSON object only.'}]}
  }
  throw Error('The model did not return a valid result.')
}
