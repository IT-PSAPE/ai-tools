import {educationSummary,examComparison,funnelSummary,pilotRubric,progressSummary,reasonSummary,type EducationRow,type ExamRow,type FunnelRow,type ProgressRow,type ReasonRow} from '@psape/domain'
import {defineTool,type AnyTool} from './tools'
import type {GuidanceItem} from './context'
import {suggestLessonOffline,teacherNote} from './lesson'

/** Where each dataset came from, so the model can say "this is sample data" when it is. */
export type Sourced<T>={rows:T[];source:string}
export type MinistryData={exam?:Sourced<ExamRow>;progress?:Sourced<ProgressRow>;funnel?:Sourced<FunnelRow>;reasons?:Sourced<ReasonRow>;education?:Sourced<EducationRow>}

const none=(what:string)=>({available:false,note:`No ${what} data has been entered yet. Ask the user to add it in the workbook.`})
/**
 * The tools are deliberately coarse and pre-aggregated: each returns a few hundred tokens of
 * finished figures and observations, never raw member rows. The model explains; code calculates.
 * Only tools for the current app are offered, so MoEV never sees MOED data and vice versa. Within an
 * app the question decides which tool runs; the chat area only shapes guidance and memory.
 */
export function createMinistryTools({workspace,data,guidance=[]}:{workspace:'moev'|'moed';area:'lesson'|'exam'|'education';data:MinistryData;guidance?:GuidanceItem[]}):AnyTool[]{
  const tools:AnyTool[]=[]
  if(workspace==='moed')tools.push(defineTool<{mode?:'all'|'in-person'|'online'}>({
    label:'Exam comparison',
    spec:{name:'exam_comparison',description:'Latest two weeks of exam participation rate and average score, overall and by physical (in-person) and online mode, with week-on-week change and key observations.',
      parameters:{type:'object',properties:{mode:{type:'string',enum:['all','in-person','online'],description:'Limit the per-mode breakdown. Default all.'}}}},
    run({mode='all'}){
      if(!data.exam?.rows.length)return none('exam')
      const c=examComparison(data.exam.rows)
      const week=(w:typeof c.current)=>w&&{week:w.week,participation:w.total.rate,average:w.total.average,participated:w.total.participated,eligible:w.total.eligible,graded:w.total.graded,incomplete:w.partial}
      return {source:data.exam.source,complete:c.complete,previous:week(c.previous),current:week(c.current),
        participationChangePp:c.participationChange,averageChangePp:c.averageChange,
        modes:c.modes.filter(m=>mode==='all'||m.mode===mode),observations:c.observations}
    }}))
  if(workspace==='moed')tools.push(defineTool({
    label:'Education summary',
    spec:{name:'education_summary',description:'Attendance rate and assignment submission rate for the latest two weeks, per class and overall, with week-on-week change.',parameters:{type:'object',properties:{}}},
    run(){
      if(!data.education?.rows.length)return none('education')
      return {source:data.education.source,...educationSummary(data.education.rows)}
    }}))
  if(workspace==='moev'){
    tools.push(defineTool<{group?:string}>({
      label:'Progression summary',
      spec:{name:'progression_summary',description:'EV progression per group and for the whole church: counts at each stage, step conversion rates and overall conversion.',
        parameters:{type:'object',properties:{group:{type:'string',maxLength:80,description:'Only this group. Omit for every group and the church total.'}}}},
      run({group}){
        const out:Record<string,unknown>={}
        if(data.progress?.rows.length){
          const rows=progressSummary(data.progress.rows)
          out.progression={source:data.progress.source,rows:group?rows.filter(r=>r.group.toLowerCase()===group.toLowerCase()||r.group==='All imported groups'):rows}
        }
        if(data.funnel?.rows.length){
          const f=funnelSummary(data.funnel.rows)
          out.funnel={source:data.funnel.source,stages:f.stages,stageNamesConfirmed:false,total:f.total,
            groups:group?f.groups.filter(g=>g.group.toLowerCase()===group.toLowerCase()):f.groups}
        }
        return Object.keys(out).length?out:none('progression')
      }}))
    // Reasons are offered only once a source for them exists, so chat never answers from figures nobody can see.
    if(data.reasons?.rows.length)tools.push(defineTool<{group?:string}>({
      label:'Reasons fruit didn’t progress',
      spec:{name:'loss_reasons',description:'Qualitative reasons recorded for fruit that did not progress to the next stage: share of each reason overall, by stage, and the top reason per group.',
        parameters:{type:'object',properties:{group:{type:'string',maxLength:80,description:'Only this group.'}}}},
      run({group}){
        if(!data.reasons?.rows.length)return none('reason')
        const rows=group?data.reasons.rows.filter(r=>r.group.toLowerCase()===group.toLowerCase()):data.reasons.rows
        return {source:data.reasons.source,...reasonSummary(rows)}
      }}))
    tools.push(defineTool<{lesson?:string}>({
      label:'BB lesson checklist',
      spec:{name:'lesson_checklist',description:'The BB lesson checklist (criteria, weights and what each looks for). Given a lesson response, also suggests a level for each criterion with an exact supporting quote.',
        parameters:{type:'object',properties:{lesson:{type:'string',maxLength:4000,description:'The lesson response to check, if the user gave one.'}}}},
      run({lesson}){
        const checklist=pilotRubric.map(c=>({label:c.label,weight:c.weight,lookFor:c.guidance}))
        if(!lesson?.trim())return {checklist}
        const r=suggestLessonOffline(lesson)
        return {checklist,suggestedScore:r.score,criteria:r.criteria.map((c,i)=>({label:pilotRubric[i].label,level:c.level,quote:c.evidence})),note:teacherNote(r.criteria)}
      }}))
  }
  if(guidance.length)tools.push(defineTool<{id:string}>({
    label:'Approved guidance',
    spec:{name:'read_guidance',description:'Read the full text of one approved guidance item by id.',parameters:{type:'object',properties:{id:{type:'string',maxLength:80}},required:['id']}},
    maxResultTokens:500,
    run({id}){
      const item=guidance.find(g=>g.id===id)
      return item?{title:item.title,kind:item.kind,body:item.body}:{error:'No approved guidance with that id.'}
    }}))
  tools.push(defineTool<{title:string;sections:{heading:string;body:string}[]}>({
    label:'Word document',
    spec:{name:'draft_document',description:'Create a downloadable Word document draft (for example a weekly report or action plan). Use only when the user asks for a document.',
      parameters:{type:'object',required:['title','sections'],properties:{title:{type:'string',maxLength:120},
        sections:{type:'array',maxItems:12,items:{type:'object',required:['heading','body'],properties:{heading:{type:'string',maxLength:120},body:{type:'string',maxLength:4000}}}}}}},
    maxResultTokens:40,
    run({title,sections},ctx){ctx.emit({kind:'document',title,sections});return 'Document draft ready for download.'}
  }))
  return tools
}
