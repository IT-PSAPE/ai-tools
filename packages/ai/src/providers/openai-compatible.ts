import type {Message,ModelProvider,ModelRequest,ModelResponse,ToolSpec} from '../types'

/**
 * One adapter for every endpoint that speaks the OpenAI chat-completions format:
 * Google Gemini (OpenAI compatibility), OpenRouter, a local Ollama or LM Studio server, and OpenAI.
 * Switching provider is a change of base URL, key and model name; nothing else in the app changes.
 */
export type CompatibleConfig={baseUrl:string;model:string;apiKey?:string;headers?:Record<string,string>;fetch?:typeof fetch;label?:string}

/** Starting points only. The meeting left the provider open; confirm model names and prices before use. */
export const providerPresets={
  gemini:{baseUrl:'https://generativelanguage.googleapis.com/v1beta/openai',model:'gemini-2.5-flash-lite'},
  openrouter:{baseUrl:'https://openrouter.ai/api/v1',model:'google/gemini-2.5-flash-lite'},
  ollama:{baseUrl:'http://localhost:11434/v1',model:'gemma3:4b'},
  openai:{baseUrl:'https://api.openai.com/v1',model:'gpt-4.1-mini'},
} as const

const toWire=(m:Message)=>m.role==='tool'?{role:'tool',tool_call_id:m.toolCallId,content:m.content}:
  m.role==='assistant'?{role:'assistant',content:m.content||null,...(m.toolCalls?.length?{tool_calls:m.toolCalls.map(c=>({id:c.id,type:'function',function:{name:c.name,arguments:c.arguments}}))}:{})}:
  {role:m.role,content:m.content}
const toolWire=(t:ToolSpec)=>({type:'function',function:{name:t.name,description:t.description,parameters:t.parameters}})

export function toRequestBody(model:string,r:Omit<ModelRequest,'signal'>){
  return {model,messages:r.messages.map(toWire),
    ...(r.tools?.length?{tools:r.tools.map(toolWire),tool_choice:'auto'}:{}),
    ...(r.maxOutputTokens?{max_tokens:r.maxOutputTokens}:{}),
    ...(r.temperature!==undefined?{temperature:r.temperature}:{}),
    ...(r.json?{response_format:{type:'json_object'}}:{})}
}
type Wire={choices?:{finish_reason?:string;message?:{content?:string|null;tool_calls?:{id?:string;function?:{name?:string;arguments?:string}}[]}}[];usage?:{prompt_tokens?:number;completion_tokens?:number};error?:{message?:string}}
export function fromResponseBody(body:Wire):ModelResponse{
  const choice=body.choices?.[0]
  if(!choice?.message)throw Error(body.error?.message??'The model returned no answer.')
  const toolCalls=(choice.message.tool_calls??[]).map((c,i)=>({id:c.id||'call_'+i,name:c.function?.name??'',arguments:c.function?.arguments??'{}'}))
  return {text:choice.message.content??'',toolCalls,
    usage:body.usage?{inputTokens:body.usage.prompt_tokens??0,outputTokens:body.usage.completion_tokens??0}:undefined,
    finish:toolCalls.length?'tool_calls':choice.finish_reason==='length'?'length':'stop'}
}
export function createCompatibleProvider(config:CompatibleConfig):ModelProvider{
  const call=config.fetch??fetch
  return {label:config.label??config.model,live:true,async complete(r){
    const res=await call(config.baseUrl.replace(/\/$/,'')+'/chat/completions',{method:'POST',signal:r.signal,
      headers:{'content-type':'application/json',...(config.apiKey?{authorization:'Bearer '+config.apiKey}:{}),...config.headers},
      body:JSON.stringify(toRequestBody(config.model,r))})
    const body=await res.json().catch(()=>({})) as Wire
    if(!res.ok)throw Error(body.error?.message??'The model provider returned '+res.status+'.')
    return fromResponseBody(body)
  }}
}
