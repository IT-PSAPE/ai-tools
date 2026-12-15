import type {Criterion,Workspace} from '@psape/domain'
import {matchGuidance,systemPrompt,type GuidanceItem} from './context'
import {clip} from './tokens'
import {runAgent,type AgentResult,type Budget,type ToolStep} from './harness'
import {createMinistryTools,type MinistryData} from './ministry-tools'
import type {Artifact} from './tools'
import type {Message,ModelProvider} from './types'

export * from './types'
export * from './tokens'
export * from './tools'
export * from './context'
export * from './harness'
export * from './ministry-tools'
export * from './lesson'
export * from './providers/openai-compatible'
export * from './providers/proxy'
export * from './providers/local'

export type Area='exam'|'education'|'lesson'
export type DraftRequest={workspace:Workspace;area:Area;task:'chat'|'report'|'lesson';instruction:string;context:string;history?:{prompt:string;response?:string}[]}
export type Draft={text:string;provider:'local-preview'|'hosted';requiresReview:true;steps?:ToolStep[];artifacts?:Artifact[];usage?:AgentResult['usage'];guidanceUsed?:string[]}
export interface DraftProvider {draft(input:DraftRequest):Promise<Draft>}
export const localPreview:DraftProvider={async draft(r){
  const hint=r.task==='lesson'?'Review each checklist item and attach a relevant excerpt before selecting a score.':
    r.task==='report'?'Check reporting coverage before interpreting the change. Ask group leads to confirm missing records.':
    'Use this prompt to outline a draft, then check it against your ministry’s approved guidance.'
  return {provider:'local-preview',requiresReview:true,text:hint}
}}

/**
 * The chat assistant: approved guidance (progressive disclosure) + scoped ministry tools + the
 * agent loop, behind the same DraftProvider interface the chat page already uses.
 */
export function createAssistant({model,data,guidance,budget}:{model:ModelProvider;data:()=>MinistryData;guidance:(area:Area)=>GuidanceItem[];budget?:Partial<Budget>}):DraftProvider{
  return {async draft(r){
    const items=guidance(r.area)
    const system=systemPrompt({workspace:r.workspace,area:r.area,guidance:items,query:r.instruction})
    const history:Message[]=(r.history??[]).flatMap(t=>t.response?[{role:'user' as const,content:t.prompt},{role:'assistant' as const,content:t.response}]:[])
    const result=await runAgent({provider:model,system:system.text,input:r.instruction,history,budget,
      tools:createMinistryTools({workspace:r.workspace,area:r.area,data:data(),guidance:items})})
    if(model.live)return {text:result.text,provider:'hosted',requiresReview:true,steps:result.steps,artifacts:result.artifacts,usage:result.usage,guidanceUsed:system.used}
    // Offline replies don't read guidance, so only an approved answer that matches the question is used, and only that is listed.
    const match=matchGuidance(items,r.instruction)
    const text=match?'From your approved memory, “'+match.title+'”:\n'+clip(match.body,700)+'\n\n'+result.text:result.text
    return {text,provider:'local-preview',requiresReview:true,steps:result.steps,artifacts:result.artifacts,usage:result.usage,guidanceUsed:match?[match.title]:[]}
  }}
}

export type LessonReview={criterion:Criterion; evidence:string; score:''|'0'|'1'|'2'}
export function reviewTotal(rows:LessonReview[]) {
  if (!rows.length || rows.some(r=>r.score==='' || !r.evidence.trim())) return null
  return {value:rows.reduce((n,r)=>n+Number(r.score),0),maximum:rows.length*2}
}
