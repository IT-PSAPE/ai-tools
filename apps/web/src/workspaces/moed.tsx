import { useState } from 'react'
import { Button, Field, Notice, Panel } from '@psape/ui'
import { demoExam, examRows, examSummary, ratio, type ExamRow } from '@psape/domain'
import { localPreview } from '@psape/ai'
import { CsvInput, exportWord, parseCsv, pct, delta } from './workflow-utils'

export function ExamTracker({rows,setRows}:{rows:ExamRow[];setRows:(r:ExamRow[])=>void}) {
  const [report,setReport]=useState('')
  const [error,setError]=useState('')
  const summary=examSummary(rows)
  const [previous,current]=summary.length===2?summary:[undefined,summary[0]]
  const comparison=current&&previous&&!current.partial&&!previous.partial?delta(current.total.rate,previous.total.rate):null
  const draft=async()=>{
    const d=await localPreview.draft({workspace:'moed',area:'exam',task:'report',instruction:'Compare exam participation and scores.',context:JSON.stringify(summary)})
    const lines=summary.flatMap(w=>[`${w.week}: ${w.total.participated}/${w.total.eligible} participated (${pct(w.total.rate)}); average ${pct(w.total.average)} across ${w.total.graded} graded exams.`,...w.modes.map(m=>`  ${m.mode}: ${pct(m.rate)} participation; ${pct(m.average)} average.`),...(w.partial?['  One participation mode is missing.']:[])])
    setReport(['DRAFT · Requires lead review',...lines,comparison?'Participation change: '+comparison:'A complete two-week comparison is unavailable.',d.text].join('\n'))
  }
  return <><Panel title="Exam tracker" description="Compare the latest two reporting weeks. Missing modes are flagged, not treated as zero.">
    <div className="cards">{summary.map(w=><article className="metric" key={w.week}><h3>{w.week}</h3><strong>{pct(w.total.rate)}</strong><p>{w.total.participated} / {w.total.eligible} participated</p><p>{pct(w.total.average)} average · {w.total.graded} graded</p>{w.modes.map(m=><p key={m.mode}>{m.mode}: {pct(m.rate)} participation · {pct(m.average)} average</p>)}{w.partial&&<Notice>Incomplete mode coverage</Notice>}</article>)}</div>
    {comparison&&<p>Participation change: <b>{comparison}</b></p>}
    <CsvInput name="MOED aggregate exam CSV" sample={demoExam} onImport={csv=>{setRows(parseCsv(csv,examRows));setReport('');setError('')}}/>
  </Panel><Panel title="Weekly report" description="The preview uses calculated figures and an editable next-action draft.">
    <Button onClick={()=>void draft()}>Draft weekly report</Button>
    {report&&<><Field label="Review report"><textarea rows={9} value={report} onChange={e=>setReport(e.target.value)}/></Field><Button onClick={()=>void exportWord('MOED exam report draft',report).catch(()=>setError('Could not export the document. Please try again.'))}>Download Word draft</Button></>}
    {error&&<Notice>{error}</Notice>}
  </Panel></>
}
export function Education() {
  const [report,setReport]=useState<string[]>([])
  const [error,setError]=useState('')
  return <Panel title="Education tracker" description="Preview attendance and assignment reporting on aggregate counts. No live records are connected.">
    <form className="stack" onChange={()=>{setReport([]);setError('')}} onSubmit={e=>{
      e.preventDefault();const fd=new FormData(e.currentTarget)
      const [scheduled,attended,due,submitted]=['scheduled','attended','due','submitted'].map(n=>Number(fd.get(n)))
      if(attended>scheduled||submitted>due){setError('Completed counts cannot exceed expected counts.');setReport([]);return}
      setError('');setReport([`${attended} / ${scheduled} attended · ${pct(ratio(attended,scheduled))}`,`${submitted} / ${due} submitted · ${pct(ratio(submitted,due))}`])
    }}>
      <div className="cards">{[['scheduled','Expected attendees'],['attended','Attended'],['due','Assignments due'],['submitted','Assignments submitted']].map(([name,label])=><Field key={name} label={label}><input type="number" name={name} required min="0" step="1" max="1000000" /></Field>)}</div>
      <Button type="submit">Calculate rates</Button>
    </form>{error&&<Notice>{error}</Notice>}{report.length>0&&<Notice>{report.join(' | ')}</Notice>}
  </Panel>
}
