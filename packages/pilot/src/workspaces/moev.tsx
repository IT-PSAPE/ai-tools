import { useState } from 'react'
import { Button, Field, Notice, Panel } from '@psape/ui'
import { demoProgress, pilotRubric, progressRows, progressSummary, rubricScore, type ProgressRow, type RubricLevel } from '@psape/domain'
import { reviewTotal, scoreLesson, type GuidanceItem, type LessonReview, type ModelProvider } from '@psape/ai'
import { CsvInput, exportWord, parseCsv, pct } from './workflow-utils'

export function ProgressTracker({rows,setRows}:{rows:ProgressRow[];setRows:(r:ProgressRow[])=>void}) {
  return <Panel title="EV progression" description="Count progression for each group and for all groups in this import. The real stage definitions still need approval.">
    <div className="table-scroll"><table><thead><tr><th>Group</th><th>Entered</th><th>Progressed</th><th>Rate</th></tr></thead><tbody>{progressSummary(rows).map((r,i)=><tr key={i}><th scope="row">{r.group}</th><td>{r.entered}</td><td>{r.progressed}</td><td>{pct(r.rate)}</td></tr>)}</tbody></table></div>
    <CsvInput name="MoEV aggregate progression CSV" sample={demoProgress} onImport={csv=>setRows(parseCsv(csv,progressRows))}/>
  </Panel>
}
export function LessonFeedback({model,guidance=[]}:{model?:ModelProvider;guidance?:GuidanceItem[]}) {
  const [lesson,setLesson]=useState('')
  const [rows,setRows]=useState<(LessonReview&{reason?:string})[]|null>(null)
  const [error,setError]=useState('')
  const [scoring,setScoring]=useState(false)
  const [suggested,setSuggested]=useState(false)
  const total=rows&&reviewTotal(rows)
  const evidenceConfirmed=rows?.every(r=>lesson.toLowerCase().includes(r.evidence.trim().toLowerCase()))
  const weighted=rows&&total&&evidenceConfirmed?rubricScore(pilotRubric,Object.fromEntries(rows.map(r=>[r.criterion.id,Number(r.score) as RubricLevel]))):null
  const patch=(i:number,p:Partial<LessonReview>)=>setRows(list=>list?.map((r,j)=>j===i?{...r,...p}:r)??null)
  const open=()=>{setError('');setSuggested(false);setRows(pilotRubric.map(criterion=>({criterion,evidence:'',score:''})))}
  const suggest=async()=>{
    if(!model)return
    setScoring(true);setError('')
    try{
      const result=await scoreLesson({provider:model,lesson,rubric:pilotRubric,guidance})
      setRows(pilotRubric.map(criterion=>{const c=result.criteria.find(x=>x.id===criterion.id)
        return {criterion,evidence:c?.evidence??'',score:c?.evidenceFound?String(c.level) as LessonReview['score']:'',reason:c?.reason}}))
      setSuggested(true)
    }catch{setError('The AI couldn’t suggest scores just now. You can still score it yourself.')}
    finally{setScoring(false)}
  }
  return <Panel title="BB lesson feedback" description="Sample checklist, not the official BB rubric. The AI can suggest a level and a quote for each item; a reviewer confirms every score.">
    <Field label="Synthetic lesson response"><textarea value={lesson} rows={5} onChange={e=>{setLesson(e.target.value);setRows(null);setError('');setSuggested(false)}}/></Field>
    <div className="actions">
      <Button disabled={!lesson.trim()} onClick={open}>Open review checklist</Button>
      <Button className="secondary" disabled={!lesson.trim()||!model?.live||scoring} onClick={()=>void suggest()}>{scoring?'Scoring…':'Suggest scores with AI'}</Button>
    </div>
    {!model?.live&&<p className="ai-suggestion">Connect an AI model to get suggested scores. You can score it yourself in the meantime.</p>}
    {suggested&&<Notice>AI suggestions filled in. Check each quote and level before you use the score. Quotes not found in the response were left blank.</Notice>}
    {rows?.map((r,i)=><section className="metric stack" key={r.criterion.id}><h3>{r.criterion.label}</h3><p>{r.criterion.guidance}</p>
      {r.reason&&<p className="ai-suggestion">AI note: {r.reason}</p>}
      <Field label={r.criterion.label+' excerpt'}><input value={r.evidence} onChange={e=>patch(i,{evidence:e.target.value})}/></Field>
      <Field label={r.criterion.label+' score'}><select value={r.score} onChange={e=>patch(i,{score:e.target.value as LessonReview['score']})}><option value="">Choose score</option><option value="0">0 · Not shown</option><option value="1">1 · Partial</option><option value="2">2 · Clear</option></select></Field>
    </section>)}
    {rows&&<Notice>{weighted!==null?`Draft review score: ${weighted} / 100`:'A score needs an excerpt from the response and a rating for each item.'}</Notice>}
    {rows&&weighted!==null&&<Button onClick={()=>void exportWord('MoEV lesson feedback draft',`DRAFT · ${weighted}/100 · Requires reviewer sign-off\n`+rows.map(r=>r.criterion.label+': '+r.score+'/2 · "'+r.evidence+'"'+(r.reason?' · '+r.reason:'')).join('\n')).catch(()=>setError('Could not export the document. Please try again.'))}>Download Word draft</Button>}
    {error&&<Notice>{error}</Notice>}
  </Panel>
}
