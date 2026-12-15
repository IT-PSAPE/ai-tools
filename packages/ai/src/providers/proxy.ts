import type {ModelProvider,ModelResponse} from '../types'

/**
 * Browser-side provider. The key never reaches the browser: requests go to the app's own
 * /api/model endpoint, which holds the key, picks the model and enforces limits.
 */
export type ProxyStatus={configured:boolean;model?:string}
export async function proxyStatus(endpoint='/api/model',call:typeof fetch=fetch):Promise<ProxyStatus>{
  try{
    const res=await call(endpoint,{method:'GET'})
    if(!res.ok)return {configured:false}
    const body=await res.json() as ProxyStatus
    return {configured:!!body.configured,model:typeof body.model==='string'?body.model:undefined}
  }catch{return {configured:false}}
}
export function createProxyProvider({app,endpoint='/api/model',label='Hosted model',fetch:call=fetch}:{app:'moev'|'moed';endpoint?:string;label?:string;fetch?:typeof fetch}):ModelProvider{
  return {label,live:true,async complete({signal,...request}){
    const res=await call(endpoint,{method:'POST',signal,headers:{'content-type':'application/json','x-psape-app':app},body:JSON.stringify(request)})
    const body=await res.json().catch(()=>({})) as ModelResponse&{error?:string}
    if(!res.ok)throw Error(body.error??'The AI service returned '+res.status+'.')
    return {text:body.text??'',toolCalls:Array.isArray(body.toolCalls)?body.toolCalls:[],usage:body.usage,finish:body.finish??'stop'}
  }}
}
