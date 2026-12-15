import {describe,expect,it,vi} from 'vitest'
import {createModelHandler} from './handler'

const env={AI_BASE_URL:'https://example.test/v1',AI_MODEL:'cheap-model',AI_API_KEY:'secret',AI_MAX_OUTPUT_TOKENS:'300',AI_DAILY_REQUEST_LIMIT:'2'}
const post=(body:unknown,app='moev')=>new Request('http://x/api/model',{method:'POST',headers:{'x-psape-app':app},body:JSON.stringify(body)})
const upstream=()=>vi.fn(async(_u:string|URL|Request,init?:RequestInit)=>new Response(JSON.stringify({choices:[{message:{content:'hi'}}],usage:{prompt_tokens:3,completion_tokens:1},echo:JSON.parse(String(init?.body))})))

describe('model proxy',()=>{
  it('reports status without exposing the key',async()=>{
    const res=await createModelHandler(env)(new Request('http://x/api/model'))
    expect(await res.json()).toEqual({configured:true,model:'cheap-model'})
    expect(await (await createModelHandler({})(new Request('http://x/api/model'))).json()).toEqual({configured:false})
  })
  it('forces the server model, caps output and forwards the key',async()=>{
    const fetch=upstream()
    const res=await createModelHandler(env,{fetch})(post({messages:[{role:'user',content:'q'}],maxOutputTokens:5000}))
    expect(await res.json()).toEqual({text:'hi',toolCalls:[],usage:{inputTokens:3,outputTokens:1},finish:'stop'})
    const sent=JSON.parse(String(fetch.mock.calls[0][1]?.body))
    expect(sent).toMatchObject({model:'cheap-model',max_tokens:300})
    expect((fetch.mock.calls[0][1]?.headers as Record<string,string>).authorization).toBe('Bearer secret')
  })
  it('rejects unknown apps, bad bodies and requests over the daily limit',async()=>{
    const handle=createModelHandler(env,{fetch:upstream()})
    expect((await handle(post({messages:[{role:'user',content:'q'}]},'other'))).status).toBe(403)
    expect((await handle(post({messages:[{role:'boss',content:'q'}]}))).status).toBe(400)
    expect((await handle(post({messages:[{role:'user',content:'q'}]}))).status).toBe(200)
    expect((await handle(post({messages:[{role:'user',content:'q'}]}))).status).toBe(200)
    expect((await handle(post({messages:[{role:'user',content:'q'}]}))).status).toBe(429)
    expect((await handle(post({messages:[{role:'user',content:'q'}]},'moed'))).status).toBe(200)
  })
  it('says when no model is configured',async()=>{
    expect((await createModelHandler({})(post({messages:[{role:'user',content:'q'}]}))).status).toBe(503)
  })
})
