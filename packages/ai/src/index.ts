import type { Criterion, Workspace } from '@psape/domain'
export type Area='exam'|'education'|'lesson'
export type DraftRequest={workspace: Workspace; area:Area; task:'chat'|'report'|'lesson'; instruction:string; context:string}
export type Draft={text:string; provider:'local-preview'|'hosted'; requiresReview:true}
export interface DraftProvider {draft(input:DraftRequest):Promise<Draft>}
export const localPreview:DraftProvider={async draft(r){
  const hint=r.task==='lesson'?'Review each checklist item and attach a relevant excerpt before selecting a score.':
    r.task==='report'?'Check reporting coverage before interpreting the change. Ask group leads to confirm missing records.':
    'Use this prompt to outline a draft, then check it against your ministry’s approved guidance.'
  return {provider:'local-preview',requiresReview:true,text:hint}
}}
export type LessonReview={criterion:Criterion; evidence:string; score:''|'0'|'1'|'2'}
export function reviewTotal(rows:LessonReview[]) {
  if (!rows.length || rows.some(r=>r.score==='' || !r.evidence.trim())) return null
  return {value:rows.reduce((n,r)=>n+Number(r.score),0),maximum:rows.length*2}
}
