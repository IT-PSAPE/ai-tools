import { useState } from 'react'
import { Button, Field, Notice, Panel } from '@psape/ui'
import { demoProgress, pilotChecklist, progressRows, progressSummary, type ProgressRow } from '@psape/domain'
import { reviewTotal, type LessonReview } from '@psape/ai'
import { CsvInput, exportWord, parseCsv, pct } from './workflow-utils'

export function ProgressTracker({rows,setRows}:{rows:ProgressRow[];setRows:(r:ProgressRow[])=>void}) {
  return <Panel title="EV progression" description="Count progression for each group and for all groups in this import. The real stage definitions still need approval.">
    <div className="table-scroll"><table><thead><tr><th>Group</th><th>Entered</th><th>Progressed</th><th>Rate</th></tr></thead><tbody>{progressSummary(rows).map((r,i)=><tr key={i}><th scope="row">{r.group}</th><td>{r.entered}</td><td>{r.progressed}</td><td>{pct(r.rate)}</td></tr>)}</tbody></table></div>
    <CsvInput name="MoEV aggregate progression CSV" sample={demoProgress} onImport={csv=>setRows(parseCsv(csv,progressRows))}/>
  </Panel>
}
export function LessonFeedback() {
  const [lesson,setLesson]=useState('')
  const [rows,setRows]=useState<LessonReview[]|null>(null)
  const [error,setError]=useState('')
  const total=rows&&reviewTotal(rows)
  const evidenceConfirmed=rows?.every(r=>lesson.toLowerCase().includes(r.evidence.trim().toLowerCase()))
  const patch=(i:number,p:Partial<LessonReview>)=>setRows(list=>list?.map((r,j)=>j===i?{...r,...p}:r)??null)
  return <Panel title="BB lesson feedback" description="Sample checklist, not the official BB rubric. In this preview a reviewer supplies the evidence and score.">
    <Field label="Synthetic lesson response"><textarea value={lesson} rows={5} onChange={e=>{setLesson(e.target.value);setRows(null);setError('')}}/></Field>
    <Button disabled={!lesson.trim()} onClick={()=>{setError('');setRows(pilotChecklist.map(criterion=>({criterion,evidence:'',score:''})))}}>Open review checklist</Button>
    {rows?.map((r,i)=><section className="metric stack" key={r.criterion.id}><h3>{r.criterion.label}</h3><p>{r.criterion.guidance}</p>
      <Field label={r.criterion.label+' excerpt'}><input value={r.evidence} onChange={e=>patch(i,{evidence:e.target.value})}/></Field>
      <Field label={r.criterion.label+' score'}><select value={r.score} onChange={e=>patch(i,{score:e.target.value as LessonReview['score']})}><option value="">Choose score</option><option value="0">0 · Not shown</option><option value="1">1 · Partial</option><option value="2">2 · Clear</option></select></Field>
    </section>)}
    {rows&&<Notice>{total&&evidenceConfirmed?`Draft review score: ${total.value} / ${total.maximum}`:'A score needs an excerpt from the response and a rating for each item.'}</Notice>}
    {rows&&total&&evidenceConfirmed&&<Button onClick={()=>void exportWord('MoEV lesson feedback draft',`DRAFT · ${total.value}/${total.maximum}\n`+rows.map(r=>r.criterion.label+': '+r.score+' · '+r.evidence).join('\n')).catch(()=>setError('Could not export the document. Please try again.'))}>Download Word draft</Button>}
    {error&&<Notice>{error}</Notice>}
  </Panel>
}
