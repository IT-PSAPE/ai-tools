import React,{useState} from 'react'
import {createRoot} from 'react-dom/client'
import Papa from 'papaparse'
import {Button,Field,Notice,Panel} from '@psape/ui'
import {demoExam,demoProgress,examRows,examSummary,pilotChecklist,progressRows,progressSummary,ratio,type Workspace,type ExamRow,type ProgressRow} from '@psape/domain'
import {localPreview,reviewTotal,type Area,type LessonReview} from '@psape/ai'
import './styles.css'

const pct=(n:number|null)=>n===null?'Not available':n.toFixed(1)+'%'
const delta=(a:number|null,b:number|null)=>a===null||b===null?'Not comparable':(a-b>0?'+':'')+(a-b).toFixed(1)+' pp'
const workspaceNames={moev:'MoEV',moed:'MOED'}
type View='tracking'|'feedback'|'education'|'chat'

function parseCsv<T>(csv:string,validate:(r:Record<string,string>[])=>T):T {
  if(csv.length>250_000) throw Error('Use a CSV under 250 KB.')
  const result=Papa.parse<Record<string,string>>(csv,{header:true,skipEmptyLines:'greedy',transformHeader:h=>h.trim()})
  if(result.errors.length || !result.data.length) throw Error('The CSV needs a header and correctly formatted data rows.')
  return validate(result.data)
}

async function exportWord(title:string,body:string) {
  const {Document,HeadingLevel,Packer,Paragraph}=await import('docx')
  const file=new Document({sections:[{children:[new Paragraph({text:title,heading:HeadingLevel.TITLE}),...body.split('\n').map(text=>new Paragraph({text}))]}]})
  const url=URL.createObjectURL(await Packer.toBlob(file))
  const a=document.createElement('a')
  a.href=url; a.download=title.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.docx'
  a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}

function CsvInput({name,sample,onImport}:{name:string;sample:string;onImport:(csv:string)=>void}) {
  const [csv,setCsv]=useState(sample)
  const [status,setStatus]=useState('')
  return <form className="stack" onSubmit={e=>{e.preventDefault();try {onImport(csv);setStatus('CSV validated and applied.')} catch(error){setStatus(error instanceof Error?error.message:'Could not read the CSV.')}}}>
    <Field label={name}><textarea rows={4} spellCheck={false} value={csv} onChange={e=>{setCsv(e.target.value);setStatus('')}}/></Field>
    <div className="actions"><Button type="submit">Apply CSV</Button><Button type="button" className="secondary" onClick={()=>{setCsv(sample);onImport(sample);setStatus('Synthetic sample restored.')}}>Restore sample</Button></div>
    {status&&<Notice>{status}</Notice>}
  </form>
}
function ExamTracker({rows,setRows}:{rows:ExamRow[];setRows:(r:ExamRow[])=>void}) {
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
function ProgressTracker({rows,setRows}:{rows:ProgressRow[];setRows:(r:ProgressRow[])=>void}) {
  return <Panel title="EV progression" description="Count progression for each group and for all groups in this import. The real stage definitions still need approval.">
    <div className="table-scroll"><table><thead><tr><th>Group</th><th>Entered</th><th>Progressed</th><th>Rate</th></tr></thead><tbody>{progressSummary(rows).map((r,i)=><tr key={i}><th scope="row">{r.group}</th><td>{r.entered}</td><td>{r.progressed}</td><td>{pct(r.rate)}</td></tr>)}</tbody></table></div>
    <CsvInput name="MoEV aggregate progression CSV" sample={demoProgress} onImport={csv=>setRows(parseCsv(csv,progressRows))}/>
  </Panel>
}
function LessonFeedback() {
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
function Education() {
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
type ChatNote={prompt:string;response:string}
type ChatKey=`${Workspace}:${Area}`
function ChatPreview({workspace,history,add,guidance,saveGuidance}:{workspace:Workspace;history:Partial<Record<ChatKey,ChatNote[]>>;add:(key:ChatKey,note:ChatNote)=>void;guidance:Partial<Record<ChatKey,string>>;saveGuidance:(key:ChatKey,text:string)=>void}){
  const [area,setArea]=useState<Area>(workspace==='moev'?'lesson':'exam')
  const [prompt,setPrompt]=useState('')
  const key:ChatKey=`${workspace}:${area}`
  return <Panel title="Chat workspace" description="Local interface preview. Replies are canned; nothing is sent to an AI provider.">
    {workspace==='moed'&&<Field label="Chat area"><select value={area} onChange={e=>{setArea(e.target.value as Area);setPrompt('')}}><option value="exam">Exam</option><option value="education">Education</option></select></Field>}
    <Field label="Draft guidance for this area"><textarea value={guidance[key]??''} onChange={e=>saveGuidance(key,e.target.value)} maxLength={2000} rows={3}/></Field>
    {history[key]?.map((n,i)=><article key={i} className="metric"><h3>{n.prompt}</h3><p>{n.response}</p></article>)}
    <form className="stack" onSubmit={e=>{e.preventDefault();const instruction=prompt.trim();if(!instruction)return;setPrompt('');void localPreview.draft({workspace,area,task:'chat',instruction,context:guidance[key]??''}).then(r=>add(key,{prompt:instruction,response:r.text}))}}>
      <Field label="Test prompt"><input value={prompt} onChange={e=>setPrompt(e.target.value)} maxLength={500}/></Field>
      <Button type="submit" disabled={!prompt.trim()}>Preview reply</Button>
    </form>
  </Panel>
}
export function App(){
  const [workspace,setWorkspace]=useState<Workspace>('moev')
  const [view,setView]=useState<View>('tracking')
  const [history,setHistory]=useState<Partial<Record<ChatKey,ChatNote[]>>>({})
  const [guidance,setGuidance]=useState<Partial<Record<ChatKey,string>>>({})
  const [exam,setExam]=useState(()=>parseCsv(demoExam,examRows))
  const [progress,setProgress]=useState(()=>parseCsv(demoProgress,progressRows))
  const tabs:[View,string][]=[['tracking',workspace==='moev'?'Progression':'Exams'],workspace==='moev'?['feedback','BB feedback']:['education','Education'],['chat','Chat']]
  return <div className={'shell '+workspace}><header><div className="wrap brandbar"><strong>PSAPE <span>AI Tools</span></strong><nav aria-label="Workspaces">
    {(['moev','moed'] as const).map(w=><Button key={w} className="secondary" aria-pressed={workspace===w} onClick={()=>{setWorkspace(w);setView('tracking')}}>{workspaceNames[w]}</Button>)}
  </nav></div></header><main className="wrap stack"><div className="intro"><span className="eyebrow">Internal tools · Pilot preview</span><h1>{workspaceNames[workspace]} workspace</h1><p>Use synthetic or de-identified aggregates only. Preview data stays in this tab and is lost on refresh.</p></div>
    <nav aria-label="Workspace sections">{tabs.map(([v,label])=><Button className="secondary" key={v} aria-pressed={view===v} onClick={()=>setView(v)}>{label}</Button>)}</nav>
    {view==='tracking'&&(workspace==='moev'?<ProgressTracker rows={progress} setRows={setProgress}/>:<ExamTracker rows={exam} setRows={setExam}/>)}
    {view==='feedback'&&<LessonFeedback/>}{view==='education'&&<Education/>}
    {view==='chat'&&<ChatPreview key={workspace} workspace={workspace} history={history} guidance={guidance} add={(key,note)=>setHistory(h=>({...h,[key]:[...(h[key]??[]),note]}))} saveGuidance={(key,value)=>setGuidance(g=>({...g,[key]:value}))}/>}
  </main></div>
}
if(import.meta.env.MODE!=='test') createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>)
