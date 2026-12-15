/// <reference types="node" />
import {fileURLToPath} from 'node:url'
import type {IncomingMessage,ServerResponse} from 'node:http'
import {loadEnv,type Plugin} from 'vite'
import {createModelHandler} from './handler'

const root=fileURLToPath(new URL('../../../',import.meta.url))
/**
 * Serves /api/model from the Vite dev and preview servers. AI_* settings come from the shell or a
 * .env.local file in the repository root. They are not prefixed with VITE_, so Vite never puts
 * them in the browser bundle.
 */
export function psapeApi():Plugin{
  let handle:ReturnType<typeof createModelHandler>
  const mount=async(req:IncomingMessage,res:ServerResponse,next:()=>void)=>{
    if(!req.url?.startsWith('/api/model'))return next()
    const chunks:Buffer[]=[]
    for await (const chunk of req)chunks.push(chunk as Buffer)
    const headers=new Headers(Object.entries(req.headers).flatMap(([k,v])=>typeof v==='string'?[[k,v] as [string,string]]:[]))
    const response=await handle(new Request('http://localhost'+req.url,{method:req.method,headers,body:req.method==='POST'?Buffer.concat(chunks):undefined}))
    res.statusCode=response.status
    response.headers.forEach((v,k)=>res.setHeader(k,v))
    res.end(await response.text())
  }
  return {name:'psape-api',
    configResolved(config){handle=createModelHandler(loadEnv(config.mode,root,'AI_'))},
    configureServer(server){server.middlewares.use((req,res,next)=>void mount(req,res,next))},
    configurePreviewServer(server){server.middlewares.use((req,res,next)=>void mount(req,res,next))}}
}
