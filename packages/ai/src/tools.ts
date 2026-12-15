import {clip,estimateTokens} from './tokens'
import type {ObjectSchema,PropSchema,ToolSpec} from './types'

export type Artifact={kind:'document';title:string;sections:{heading:string;body:string}[]}
export type ToolContext={signal?:AbortSignal;emit:(artifact:Artifact)=>void}
export type Tool<A=Record<string,unknown>>={
  spec:ToolSpec
  /** Short label for the UI, for example "Exam comparison". */
  label:string
  run:(args:A,ctx:ToolContext)=>unknown|Promise<unknown>
  /** Upper bound for what this tool may put back into the context. */
  maxResultTokens?:number
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyTool=Tool<any>
export const defineTool=<A,>(tool:Tool<A>)=>tool

type Check={ok:true;value:Record<string,unknown>}|{ok:false;error:string}
function checkValue(schema:PropSchema,value:unknown,path:string):string|null{
  switch(schema.type){
    case 'string':
      if(typeof value!=='string')return path+' must be a string'
      if(schema.enum&&!schema.enum.includes(value))return path+' must be one of '+schema.enum.join(', ')
      if(schema.maxLength!==undefined&&value.length>schema.maxLength)return path+' is too long'
      return null
    case 'number':case 'integer':
      if(typeof value!=='number'||!Number.isFinite(value)||(schema.type==='integer'&&!Number.isInteger(value)))return path+' must be a '+schema.type
      if(schema.minimum!==undefined&&value<schema.minimum)return path+' must be at least '+schema.minimum
      if(schema.maximum!==undefined&&value>schema.maximum)return path+' must be at most '+schema.maximum
      return null
    case 'boolean':return typeof value==='boolean'?null:path+' must be true or false'
    case 'array':
      if(!Array.isArray(value))return path+' must be a list'
      if(schema.maxItems!==undefined&&value.length>schema.maxItems)return path+' has too many items'
      for(const [i,v] of value.entries()){const e=checkValue(schema.items,v,`${path}[${i}]`);if(e)return e}
      return null
    case 'object':return checkObject(schema,value,path)
  }
}
function checkObject(schema:{properties:Record<string,PropSchema>;required?:readonly string[]},value:unknown,path:string):string|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return path+' must be an object'
  const record=value as Record<string,unknown>
  for(const key of schema.required??[])if(record[key]===undefined)return `${path}.${key} is required`
  for(const [key,v] of Object.entries(record)){
    const prop=schema.properties[key]
    if(!prop)return `${path}.${key} is not a known argument`
    const e=checkValue(prop,v,`${path}.${key}`);if(e)return e
  }
  return null
}
/** Parse and validate model-supplied JSON arguments against a tool's schema. */
export function validateArgs(schema:ObjectSchema,raw:string):Check{
  let value:unknown
  try{value=raw.trim()?JSON.parse(raw):{}}catch{return {ok:false,error:'Arguments were not valid JSON.'}}
  const error=checkObject(schema,value,'args')
  return error?{ok:false,error}:{ok:true,value:value as Record<string,unknown>}
}

/**
 * Serialise a tool result as compactly as possible: no whitespace, numbers rounded to one decimal,
 * empty values dropped and long lists shortened with a count, then clipped to the token cap.
 */
export function compactResult(value:unknown,maxTokens=600,maxItems=20):string{
  const shrink=(v:unknown):unknown=>{
    if(typeof v==='number')return Number.isInteger(v)?v:Math.round(v*10)/10
    if(Array.isArray(v)){
      const kept=v.slice(0,maxItems).map(shrink)
      return v.length>maxItems?[...kept,`+${v.length-maxItems} more`]:kept
    }
    if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).flatMap(([k,x])=>x===undefined||x===null||x===''||(Array.isArray(x)&&!x.length)?[]:[[k,shrink(x)]]))
    return v
  }
  const text=typeof value==='string'?value:JSON.stringify(shrink(value))
  return estimateTokens(text)>maxTokens?clip(text,maxTokens):text
}
