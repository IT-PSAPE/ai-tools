import {useState,type ReactNode} from 'react'
import {Bar,BookOpen,Button,Delta,Download,EmptyState,MessageSquare,Stat,Upload} from '@psape/ui'
import {demoEducation,educationRows,educationSummary,type EducationRow} from '@psape/domain'
import {CsvDialog,dateLabel,exportWord,PageAlert,parseCsv,pct} from './workflow-utils'

const columns='week, cohort, expected, attended, due, submitted'
const toCsv=(rows:EducationRow[])=>['week,cohort,expected,attended,due,submitted',...rows.map(r=>[r.week,r.cohort,r.expected,r.attended,r.due,r.submitted].join(','))].join('\n')

/** MOED education: attendance and assignment submission for the latest week, compared with the week before. */
export function Education({rows,setRows,onAsk,header}:{rows:EducationRow[];setRows:(rows:EducationRow[])=>void;onAsk:(prompt:string)=>void;header:(actions:ReactNode)=>ReactNode}) {
  const [importing,setImporting]=useState(false)
  const [error,setError]=useState('')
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
      <Button variant="secondary" aria-label="Import" onClick={()=>setImporting(true)}><Upload size={15} aria-hidden/><span className="hide-sm">Import</span></Button>
      <Button variant="secondary" aria-label="Export report" disabled={!now} onClick={report}><Download size={15} aria-hidden/><span className="hide-sm">Export report</span></Button>
    </>)}
    {error&&<PageAlert onDismiss={()=>setError('')}>{error}</PageAlert>}
    <div className="work-body narrow">
      {now?<>
        <div className="work-intro"><h2>Week of {dateLabel(now.week)}</h2><p>{before?<>Compared with the week of {dateLabel(before.week)}</>:'Import a second week to see the change.'}</p></div>
        <div className="ui-card stat-row">
          <Stat label="Attendance" value={pct(now.attendance)} delta={summary.attendanceChange}/>
          <Stat label="Assignments submitted" value={pct(now.submission)} delta={summary.submissionChange}/>
          {lowest&&<Stat label="Lowest attendance" value={lowest.cohort} note={pct(lowest.attendance)+' attended'}/>}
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
      </>:<div className="ui-card"><EmptyState icon={<BookOpen size={22}/>} title="No education data yet" action={<Button onClick={()=>setImporting(true)}><Upload size={15} aria-hidden/>Import data</Button>}>Import attendance and assignment counts for each class to see this week’s rates.</EmptyState></div>}
    </div>
    <CsvDialog open={importing} title="Import education data" columns={columns} current={toCsv(rows)} sample={demoEducation}
      onApply={csv=>{setRows(parseCsv(csv,educationRows));setError('')}} onClose={()=>setImporting(false)}/>
  </section>
}
