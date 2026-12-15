import {useRef,useState,type ComponentProps} from 'react'
import {Workbook} from '@fortune-sheet/react'
import '@fortune-sheet/react/dist/index.css'
import {Button,Field,Notice} from '@psape/ui'
import type { Workspace } from '@psape/domain'
import {columns,headings,label,sheets,validated,type Value} from './model'
import {exportWord,pct} from '../workspaces/workflow-utils'

type Data=ComponentProps<typeof Workbook>['data']
const maxRows=100
function initial(app:Workspace,rows:Value[][]):Data{
 return sheets(app,rows).map(({name,rows},order)=>({name,id:name,order,status:order===0?1:0,row:101,column:12,config:{columnlen:Object.fromEntries((order===0?[112,116,94,114,94,112]:[190,115]).map((w,i)=>[i,w]))},luckysheet_select_save:[{row:[0,0],column:[0,0],row_focus:0,column_focus:0}],
   calcChain:rows.flatMap((row,r)=>row.flatMap((value,c)=>typeof value==='object'?[{r,c,id:name}]:[])),
   celldata:rows.flatMap((row,r)=>row.map((value,c)=>({r,c,v:typeof value==='object'?{f:'='+value.formula,v:value.result,m:String(value.result??''),ff:'Arial'}:{
     v:value,m:String(value),ff:'Arial',...(r===0?{bg:'#edf2ef',bl:1 as const}:{})
   }})))}))
}
function toRows(app:Workspace,data:Data):Value[][]{
 const tab=data.find(s=>s.name==='Entries')
 if(!tab)throw Error('The Entries sheet is missing. Restore the pilot template.')
 const col=columns(app)
 const grid:Map<number,Map<number,Value>>=new Map()
 const save=(r:number,c:number,cell:{v?:unknown; f?:string}|null|undefined)=>{
   if(!cell||c>=col.length)return
   const value=cell.f?{formula:cell.f.replace(/^=/,'')}:cell.v
   if(typeof value!=='number'&&typeof value!=='string'&&(!value||typeof value!=='object'||!('formula' in value)))return
   if(value==='')return
   if(r>maxRows)throw Error('The pilot supports 100 entry rows.')
   let line=grid.get(r);if(!line){line=new Map();grid.set(r,line)}
   const numericColumn=app==='moed'?c>=2:c>=1
   line.set(c,r>0&&numericColumn&&typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value.trim())?Number(value):value as Value)
 }
 if(tab.data?.length)tab.data.forEach((row,r)=>row?.forEach((cell,c)=>save(r,c,cell)))
 else tab.celldata?.forEach(cell=>save(cell.r,cell.c,cell.v))
 if(headings(app).some((k,i)=>grid.get(0)?.get(i)!==k))throw Error('The Entries headers changed. Use the original column labels.')
 return [...grid.entries()].filter(([r])=>r>0).sort(([a],[b])=>a-b).map(([,row])=>col.map((_,i)=>row.get(i)??''))
}
async function downloadXlsx(app:Workspace,rows:Value[][]){
 const {Workbook:ExcelWorkbook}=await import('exceljs')
 const file=new ExcelWorkbook()
 file.calcProperties.fullCalcOnLoad=true
 for(const input of sheets(app,rows)){
  const sheet=file.addWorksheet(input.name)
  input.rows.forEach((line,r)=>line.forEach((value,c)=>{
   sheet.getCell(r+1,c+1).value=value
  }))
  sheet.getRow(1).font={bold:true}
  sheet.columns.forEach(c=>{c.width=20})
 }
 const buf=await file.xlsx.writeBuffer()
 const url=URL.createObjectURL(new Blob([new Uint8Array(buf)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
 const link=document.createElement('a');link.href=url;link.download=app+'-pilot.xlsx';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export function WorkbookPage({workspace,entryRows,onApply}:{workspace:Workspace;entryRows:Value[][];onApply:(rows:Value[][])=>void}){
 const [source,setSource]=useState(()=>initial(workspace,entryRows))
 const [generation,setGeneration]=useState(0)
 const [dirty,setDirty]=useState(false)
 const [message,setMessage]=useState('')
 const [working,setWorking]=useState(false)
 const [draft,setDraft]=useState('')
 const latest=useRef(source)
 const report=validated(workspace,entryRows)
 const [earlier,recent]=report.kind==='exam'?(report.rows.length===2?report.rows:[undefined,report.rows[0]]):[]
 const comparison=earlier&&recent&&!earlier.partial&&!recent.partial&&earlier.total.rate!==null&&recent.total.rate!==null?recent.total.rate-earlier.total.rate:null
 const readCurrent=()=>{const rows=toRows(workspace,latest.current);validated(workspace,rows);return rows}
 const showError=(e:unknown)=>setMessage(e instanceof Error?e.message:'Unable to read the workbook.')
 return <div className="workbook-layout">
  <div className="detail-head"><div><p className="eyebrow">Reporting · Synthetic pilot</p><h1>{label(workspace)}</h1><p>Edit aggregate entries. Use the Summary tab to check linked totals.</p></div>
   <div className="actions"><Button className="secondary" disabled={working} onClick={async()=>{setWorking(true);setMessage('');try{await downloadXlsx(workspace,readCurrent());setMessage('Excel workbook downloaded.')}catch(e){showError(e)}finally{setWorking(false)}}}>{working?'Preparing Excel…':'Download Excel'}</Button>
   <Button onClick={()=>{try{onApply(readCurrent());setDraft('');setDirty(false);setMessage('Analysis updated from the workbook.')}catch(e){showError(e)}}}>Apply to analysis</Button></div>
  </div>
  {message&&<Notice>{message}</Notice>}
  <div className="workbook-stage"><Workbook key={generation} data={source} showToolbar={false} showFormulaBar showSheetTabs forceCalculation allowEdit onChange={next=>{latest.current=next;try{setDirty(JSON.stringify(toRows(workspace,next))!==JSON.stringify(entryRows))}catch{setDirty(true)}}}/></div>
  <div className="workbook-foot"><span>{dirty?'Review and apply edits to refresh the analysis.':'Analysis uses the last validated entries.'}</span><Button className="secondary" onClick={()=>{const s=initial(workspace,entryRows);latest.current=s;setSource(s);setGeneration(n=>n+1);setDirty(false);setMessage('Restored the last applied rows.')}}>Discard unapplied edits</Button></div>
  <section className="panel analysis-panel" aria-label="Workbook analysis"><h2>Analysis</h2>
   {report.kind==='exam'?<><p className="muted">Weekly rates use eligible counts. Average scores use graded counts.</p><div className="analysis-cards">{report.rows.map(w=><article key={w.week} className="metric"><h3>{w.week}</h3><strong>{pct(w.total.rate)}</strong><p>{w.total.participated}/{w.total.eligible} participated · {pct(w.total.average)} mean score</p>{w.modes.map(m=><p key={m.mode}>{m.mode}: {pct(m.rate)} participation · {pct(m.average)} mean score</p>)}{w.partial&&<p>One participation mode is missing.</p>}</article>)}</div>
    <p>{comparison===null?'Two complete weeks are needed for comparison.':'Participation change: '+(comparison>0?'+':'')+comparison.toFixed(1)+' pp'}</p></>:<><p className="muted">Progression uses progressed ÷ entered, per group and across the imported groups.</p><div className="analysis-cards">{report.rows.map(w=><article key={w.group} className="metric"><h3>{w.group}</h3><strong>{pct(w.rate)}</strong><p>{w.progressed}/{w.entered} progressed</p></article>)}</div></>}
  </section>
  {report.kind==='exam'&&<section className="panel analysis-panel"><h2>Weekly report draft</h2><p className="muted">Draft a reviewable Word report from the last validated workbook rows.</p>
   <Button onClick={()=>setDraft(['DRAFT · Requires lead review',...report.rows.map(w=>w.week+': '+w.total.participated+'/'+w.total.eligible+' participated; '+pct(w.total.average)+' average score.'),'Next step: verify incomplete weeks before drawing a conclusion.'].join('\n'))}>Draft weekly report</Button>
   {draft&&<><Field label="Review report"><textarea value={draft} rows={6} onChange={e=>setDraft(e.target.value)}/></Field><Button onClick={()=>void exportWord('MOED exam report draft',draft).catch(showError)}>Download Word draft</Button></>}
  </section>}
 </div>
}
