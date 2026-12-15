import type {Message} from './types'
// A cheap, dependency-free estimate (about 4 characters per token for English).
// It is only used for budgeting; billed usage comes from the provider when it reports it.
export const estimateTokens=(text:string)=>Math.ceil(text.length/4)
export const messageTokens=(m:Message)=>4+estimateTokens(m.content)+(m.role==='assistant'&&m.toolCalls?estimateTokens(JSON.stringify(m.toolCalls)):0)
export const totalTokens=(ms:Message[])=>ms.reduce((n,m)=>n+messageTokens(m),0)
/** Cut text to roughly maxTokens, saying how much was left out so the model knows it is partial. */
export function clip(text:string,maxTokens:number){
  const limit=maxTokens*4
  if(text.length<=limit)return text
  return text.slice(0,Math.max(0,limit-40))+` …[clipped ${text.length-limit+40} chars]`
}
