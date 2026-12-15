// Relative imports keep this file loadable from vite.config.ts, which Node runs without the bundler.
import {createCompatibleProvider} from '../../ai/src/providers/openai-compatible'
import type {Message,ModelRequest,ToolSpec} from '../../ai/src/types'

/**
 * The only place an AI key lives. The browser sends messages and tool definitions; this handler
 * picks the model, caps output, limits daily requests per app and forwards to the provider.
 * It is a standard fetch handler, so it runs in the Vite dev server, Node, Cloudflare Workers or Vercel.
 */
export type ServerEnv={
  AI_BASE_URL?:string;AI_API_KEY?:string;AI_MODEL?:string
  /** Ceiling on each reply. Default 800. */
  AI_MAX_OUTPUT_TOKENS?:string
  /** Requests per app per UTC day. Default 300. Set it from the agreed monthly budget. */
  AI_DAILY_REQUEST_LIMIT?:string
  /** Comma-separated app ids allowed to call. Default "moev,moed". */
  AI_ALLOWED_APPS?:string
}
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}})
const roles=new Set(['system','user','assistant','tool'])
function readRequest(raw:unknown):Omit<ModelRequest,'signal'>{
  const r=raw as {messages?:unknown;tools?:unknown;maxOutputTokens?:unknown;temperature?:unknown;json?:unknown}
  if(!Array.isArray(r?.messages)||!r.messages.length||r.messages.length>80)throw Error('Send between 1 and 80 messages.')
  for(const m of r.messages)if(!m||typeof m!=='object'||!roles.has((m as Message).role)||typeof (m as Message).content!=='string')throw Error('Each message needs a role and text content.')
  if(r.tools!==undefined&&(!Array.isArray(r.tools)||r.tools.length>16))throw Error('Send at most 16 tools.')
  return {messages:r.messages as Message[],tools:r.tools as ToolSpec[]|undefined,
    maxOutputTokens:typeof r.maxOutputTokens==='number'?r.maxOutputTokens:undefined,
    temperature:typeof r.temperature==='number'?Math.min(Math.max(r.temperature,0),1):undefined,json:r.json===true}
}
export function createModelHandler(env:ServerEnv,{fetch:call=fetch,now=()=>new Date()}:{fetch?:typeof fetch;now?:()=>Date}={}){
  const configured=!!(env.AI_BASE_URL&&env.AI_MODEL)
  const cap=Number(env.AI_MAX_OUTPUT_TOKENS)||800
  const limit=Number(env.AI_DAILY_REQUEST_LIMIT)||300
  const apps=new Set((env.AI_ALLOWED_APPS??'moev,moed').split(',').map(s=>s.trim()).filter(Boolean))
  const counts=new Map<string,number>()
  return async function handle(request:Request):Promise<Response>{
    if(request.method==='GET')return json({configured,model:configured?env.AI_MODEL:undefined})
    if(request.method!=='POST')return json({error:'Use GET or POST.'},405)
    if(!configured)return json({error:'No AI model is configured on the server.'},503)
    const app=request.headers.get('x-psape-app')??''
    if(!apps.has(app))return json({error:'Unknown app.'},403)
    const text=await request.text()
    if(text.length>200_000)return json({error:'The request is too large.'},413)
    let body:Omit<ModelRequest,'signal'>
    try{body=readRequest(JSON.parse(text))}catch(e){return json({error:e instanceof Error?e.message:'Invalid request.'},400)}
    const key=app+':'+now().toISOString().slice(0,10)
    const used=counts.get(key)??0
    if(used>=limit)return json({error:'Today’s AI limit for this app has been reached. It resets at midnight UTC.'},429)
    counts.set(key,used+1)
    try{
      const provider=createCompatibleProvider({baseUrl:env.AI_BASE_URL!,model:env.AI_MODEL!,apiKey:env.AI_API_KEY,fetch:call})
      return json(await provider.complete({...body,maxOutputTokens:Math.min(body.maxOutputTokens??cap,cap),signal:request.signal}))
    }catch{
      return json({error:'The AI provider didn’t answer. Please try again.'},502)
    }
  }
}
