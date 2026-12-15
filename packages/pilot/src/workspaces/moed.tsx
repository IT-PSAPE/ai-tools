import {useState,type ReactNode} from 'react'
import {Bar,BookOpen,Button,ConfirmDialog,Delta,Download,EmptyState,MessageSquare,PencilLine,Stat,Undo2,Upload} from '@psape/ui'
import {EntryTable,blank,type Cell,type EntryColumn,type Problem} from '../entry-table'
import {demoEducation,educationRows,educationSummary,type EducationRow} from '@psape/domain'
import {CsvDialog,dateLabel,exportWord,PageAlert,parseCsv,pct} from './workflow-utils'


const columns='Week, Class, Expected, Attended, Assignments due, Submitted'
const head='Week,Class,Expected,Attended,Assignments due,Submitted'
// Plain headings and the older field names both import.
const headers:Record<string,string>={week:'week',class:'cohort',cohort:'cohort',expected:'expected',attended:'attended','assignments due':'due',due:'due',submitted:'submitted'}
const sample=demoEducation.replace(/^[^\n]*/,head)
const fields:EntryColumn[]=[{key:'week',label:'Week',kind:'date'},{key:'cohort',label:'Class',kind:'text'},{key:'expected',label:'Expected',kind:'number'},{key:'attended',label:'Attended',kind:'number'},{key:'due',label:'Assignments due',kind:'number'},{key:'submitted',label:'Submitted',kind:'number'}]
const toCells=(rows:EducationRow[]):Cell[][]=>rows.map(r=>fields.map(f=>r[f.key as keyof EducationRow]))
const toCsv=(rows:EducationRow[])=>[head,...rows.map(r=>[r.week,r.cohort,r.expected,r.attended,r.due,r.submitted].join(','))].join('\n')

/** MOED education: attendance and assignment submission for the latest week, compared with the week before. */
export function Education({rows,setRows,draft:editing,onDraft:setEditing,onAsk,header}:{rows:EducationRow[];setRows:(rows:EducationRow[])=>void;draft:Cell[][]|null;onDraft:(rows:Cell[][]|null)=>void;onAsk:(prompt:string)=>void;header:(actions:ReactNode)=>ReactNode}) {
  const [importing,setImporting]=useState(false)
  const [error,setError]=useState('')
  const [imported,setImported]=useState<{note:string;previous:EducationRow[]}|null>(null)
  const [leaving,setLeaving]=useState(false)
  const [problem,setProblem]=useState<Problem|null>(null)
  const startEdit=()=>{setEditing(rows.length?toCells(rows):[fields.map(()=>'')]);setProblem(null)}
  // Edits live with the app, so they survive opening another page or reloading. Cancel asks before dropping them.
  const changed=!!editing&&JSON.stringify(editing.filter(r=>!blank(r)).map(r=>r.map(String)))!==JSON.stringify(toCells(rows).map(r=>r.map(String)))
  const cancel=()=>{if(changed)setLeaving(true);else{setEditing(null);setProblem(null)}}
  const saveEdit=()=>{
    if(!editing)return
    const filled=editing.map((row,i)=>({row,i})).filter(({row})=>!blank(row))
    try{
      if(!filled.length)throw Error('Enter at least one row.')
      const next=educationRows(filled.map(({row})=>Object.fromEntries(fields.map((f,c)=>[f.key,String(row[c]??'')]))))
      setImported({note:'Saved your changes.',previous:rows});setRows(next);setEditing(null);setProblem(null)
    }catch(e){
      const message=e instanceof Error?e.message:'Check the rows.',m=/^Row (\d+):/.exec(message)
      const row=m?(filled[Number(m[1])-1]?.i??0)+1:undefined
      setProblem({message:row?message.replace(/^Row \d+:/,'Row '+row+':'):message,row})
    }
  }
  const summary=educationSummary(rows)
  const [before,now]=summary.weeks.length===2?summary.weeks:[undefined,summary.weeks[0]]
  const previous=(cohort:string)=>before?.cohorts.find(c=>c.cohort===cohort)
  const diff=(a:number|null,b:number|null|undefined)=>a===null||b===null||b===undefined?null:Math.round((a-b)*10)/10
  const lowest=now?.cohorts.filter(c=>c.attendance!==null).sort((a,b)=>(a.attendance??0)-(b.attendance??0))[0]
  const report=()=>{
    if(!now)return
    const lines=['DRAFT · Requires lead review',`Week of ${dateLabel(now.week)}`+(before?` compared with ${dateLabel(before.week)}`:''),'',
      `Attendance: ${pct(now.attendance)}`+(summary.attendanceChange!==null?` (${summary.attendanceChange>0?'+':''}${summary.attendanceChange} pts)`:''),
      `Assignments submitted: ${pct(now.submission)}`+(summary.submissionChange!==null?` (${summary.submissionChange>0?'+':''}${summary.submissionChange} pts)`:''),'',
      ...now.cohorts.map(c=>`${c.cohort}: ${pct(c.attendance)} attendance, ${pct(c.submission)} submitted.`)]
    void exportWord('MOED education update',lines.join('\n')).catch(()=>setError('The update couldn’t be downloaded. Try again.'))
  }
  return <section className="work" aria-label="Education">
    {header(<>
      <Button variant="ghost" aria-label="Ask about this" onClick={()=>onAsk('How are attendance and assignment submission trending, and which class needs attention?')}><MessageSquare size={15} aria-hidden/><span className="hide-sm">Ask about this</span></Button>
      <Button variant="secondary" aria-label="Edit data" disabled={!!editing} onClick={startEdit}><PencilLine size={15} aria-hidden/><span className="hide-sm">Edit data</span></Button>
      <Button variant="secondary" aria-label="Import" disabled={!!editing} onClick={()=>setImporting(true)}><Upload size={15} aria-hidden/><span className="hide-sm">Import</span></Button>
      <Button variant="secondary" aria-label="Export report" disabled={!now} onClick={report}><Download size={15} aria-hidden/><span className="hide-sm">Export report</span></Button>
    </>)}
    <ConfirmDialog open={leaving} danger title="Discard your changes?" confirm="Discard changes" text="The rows you edited haven’t been saved." onConfirm={()=>{setEditing(null);setProblem(null);setLeaving(false)}} onClose={()=>setLeaving(false)}/>
    {error&&<PageAlert onDismiss={()=>setError('')}>{error}</PageAlert>}
    {imported&&<PageAlert tone="ok" onDismiss={()=>setImported(null)} action={<Button variant="ghost" size="sm" onClick={()=>{setRows(imported.previous);setImported(null)}}><Undo2 size={14} aria-hidden/>Undo</Button>}>{imported.note}</PageAlert>}
    {problem&&<PageAlert tone="warn"><span id="entry-problem">{problem.message}</span></PageAlert>}
    {editing?<div className="work-body narrow">
      <div className="work-intro"><h2>Edit education data</h2><p>One row for each class and week. Changes apply when you save.</p></div>
      <div className="ui-card edit-card"><EntryTable caption="Education rows" columns={fields} rows={editing} onRows={r=>{setEditing(r);setProblem(null)}} problem={problem??undefined}/></div>
      <div className="edit-actions"><Button variant="secondary" onClick={cancel}>Cancel</Button><Button onClick={saveEdit}>Save changes</Button></div>
    </div>:<div className="work-body narrow">
      {now?<>
        <div className="work-intro"><h2>Week of {dateLabel(now.week)}</h2><p>{before?<>Compared with the week of {dateLabel(before.week)}</>:'Import a second week to see the change.'}</p></div>
        <div className="ui-card stat-row">
          <Stat label="Attendance" value={pct(now.attendance)} delta={summary.attendanceChange}/>
          <Stat label="Assignments submitted" value={pct(now.submission)} delta={summary.submissionChange}/>
          {lowest&&<Stat label="Lowest attendance" value={pct(lowest.attendance)} note={lowest.cohort}/>}
        </div>
        <div className="ui-card">
          <div className="card-head"><h2>By class</h2></div>
          <div className="table-scroll"><table className="data-table">
            <thead><tr><th scope="col">Class</th><th scope="col">Attendance</th><th scope="col">Assignments submitted</th></tr></thead>
            <tbody>{now.cohorts.map(c=>{const p=previous(c.cohort),da=diff(c.attendance,p?.attendance),ds=diff(c.submission,p?.submission);return <tr key={c.cohort}>
              <th scope="row">{c.cohort}</th>
              <td><div className="meter-cell"><Bar value={c.attendance} label={c.cohort+' attendance'}/><span>{pct(c.attendance)}</span>{da!==null&&<Delta value={da}/>}</div></td>
              <td><div className="meter-cell"><Bar value={c.submission} label={c.cohort+' assignments submitted'}/><span>{pct(c.submission)}</span>{ds!==null&&<Delta value={ds}/>}</div></td>
            </tr>})}</tbody>
          </table></div>
        </div>
      </>:<EmptyState icon={<BookOpen size={22}/>} title="No education data yet" action={<Button onClick={()=>setImporting(true)}><Upload size={15} aria-hidden/>Import data</Button>}>Import attendance and assignment counts for each class to see this week’s rates.</EmptyState>}
    </div>}
    <CsvDialog open={importing} title="Import education data" columns={columns} current={toCsv(rows)} sample={sample} template={{name:'education-template.csv',csv:sample}}
      onApply={csv=>{const next=parseCsv(csv,educationRows,headers);const weeks=new Set(next.map(r=>r.week)).size,classes=new Set(next.map(r=>r.cohort.toLowerCase())).size
        setImported({note:`Imported ${weeks} ${weeks===1?'week':'weeks'} for ${classes} ${classes===1?'class':'classes'}. This replaced the earlier data.`,previous:rows});setRows(next);setError('')}} onClose={()=>setImporting(false)}/>
  </section>
}
