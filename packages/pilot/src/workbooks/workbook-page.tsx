import {useEffect,useRef,useState,type ComponentProps, type MutableRefObject, type ReactNode} from 'react'
import {Workbook} from '@fortune-sheet/react'
import '@fortune-sheet/react/dist/index.css'
import {Button,Dialog,Download,Field,PanelRight,X} from '@psape/ui'
import type { Workspace } from '@psape/domain'
import {columns,headings,label,sheets,validated,type Value} from './model'
import {exportWord,pct} from '../workspaces/workflow-utils'

export type WorkbookSnapshot=ComponentProps<typeof Workbook>['data']
type Data=WorkbookSnapshot
const maxRows=100
function initial(app:Workspace,rows:Value[][]):Data{
 return sheets(app,rows).map(({name,rows},order)=>({name,id:name,order,status:order===0?1:0,row:101,column:40,config:{columnlen:Object.fromEntries((order===0?[112,116,94,114,94,112]:[190,115]).map((w,i)=>[i,w]))},luckysheet_select_save:[{row:[0,0],column:[0,0],row_focus:0,column_focus:0}],
   calcChain:rows.flatMap((row,r)=>row.flatMap((value,c)=>typeof value==='object'?[{r,c,id:name}]:[])),
   celldata:rows.flatMap((row,r)=>row.map((value,c)=>({r,c,v:typeof value==='object'?{f:'='+value.formula,v:value.result,m:String(value.result??''),ff:'Arial'}:{
     v:value,m:String(value),ff:'Arial',...(r===0?{bg:'#edf2ef',bl:1 as const}:{})
   }})))}))
}
// FortuneSheet emits an updated dense grid, while its initial seed is sparse.
// Rebuild the seed on reopen so an early onChange cannot reinstate old cells.
function restore(snapshot:Data):Data{
 return snapshot.map(sheet=>sheet.data?.length?{
  ...sheet,
  data:undefined,
  celldata:sheet.data.flatMap((row,r)=>row?.flatMap((v,c)=>v?[{r,c,v}]:[])??[])
 }:sheet)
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
export function WorkbookPage({workspace,entryRows,onApply,snapshot,navigationControls}:{workspace:Workspace;entryRows:Value[][];onApply:(rows:Value[][])=>void;snapshot:MutableRefObject<Data|undefined>;navigationControls:ReactNode}){
 const [source]=useState(()=>snapshot.current?restore(snapshot.current):initial(workspace,entryRows))
 const [analysis,showAnalysis]=useState(false)
 const [small,setSmall]=useState(()=>window.matchMedia('(max-width: 720px)').matches)
 const [issue,setIssue]=useState('')
 const [exportError,setExportError]=useState('')
 const [working,setWorking]=useState(false)
 const [draft,setDraft]=useState('')
 const latest=useRef(source)
 const latestValid=useRef(JSON.stringify(entryRows))
 const analysisButton=useRef<HTMLButtonElement>(null)
 useEffect(()=>{
   const mq=window.matchMedia('(max-width: 720px)')
   const update=()=>setSmall(mq.matches)
   mq.addEventListener('change',update)
   return()=>mq.removeEventListener('change',update)
 },[])
 useEffect(()=>{
   if(!analysis||small)return
   const close=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!event.defaultPrevented){showAnalysis(false);analysisButton.current?.focus()}}
   window.addEventListener('keydown',close)
   return()=>window.removeEventListener('keydown',close)
 },[analysis,small])
 const report=validated(workspace,entryRows)
 const [earlier,recent]=report.kind==='exam'?(report.rows.length===2?report.rows:[undefined,report.rows[0]]):[]
 const comparison=earlier&&recent&&!earlier.partial&&!recent.partial&&earlier.total.rate!==null&&recent.total.rate!==null?recent.total.rate-earlier.total.rate:null
 const readCurrent=()=>{const rows=toRows(workspace,latest.current);validated(workspace,rows);return rows}
 const update=(next:Data)=>{
   latest.current=next;snapshot.current=next
   try{
     const rows=readCurrent(),key=JSON.stringify(rows)
     if(key!==latestValid.current){latestValid.current=key;onApply(rows);setDraft('')}
     setIssue('')
   }catch(e){setIssue(e instanceof Error?e.message:'Check the entries.')}
 }
 const download=async()=>{
   setWorking(true);setExportError('')
   try{await downloadXlsx(workspace,readCurrent())}
   catch(e){setExportError(e instanceof Error?e.message:'Could not export the workbook.')}
   finally{setWorking(false)}
 }
 const analysisBody=<div className="insight-body">
  {issue?<p role="alert" className="workbook-error">Fix the entries to update analysis. {issue}</p>:report.kind==='exam'?<>
   <div className="insight-summary"><span>Participation change</span><strong>{comparison===null?'—':(comparison>0?'+':'')+comparison.toFixed(1)+' pp'}</strong>{comparison===null&&<p>Two complete weeks are needed.</p>}</div>
   <div className="insight-weeks">{[...report.rows].reverse().map(w=><section key={w.week}>
    <h3>{new Date(w.week+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</h3>
    <dl><div><dt>Participation</dt><dd>{pct(w.total.rate)}</dd></div><div><dt>Average score</dt><dd>{pct(w.total.average)}</dd></div>
    <div><dt>Graded</dt><dd>{w.total.graded}</dd></div>{w.modes.map(m=><div key={m.mode}><dt>{m.mode==='online'?'Online':'In person'}</dt><dd>{m.participated}/{m.eligible}</dd></div>)}</dl>
    {w.partial&&<p>One participation mode hasn’t been recorded.</p>}
   </section>)}</div>
   <button className="text-action" onClick={()=>setDraft(['DRAFT · Requires lead review',...report.rows.map(w=>w.week+': '+w.total.participated+'/'+w.total.eligible+' participated; '+pct(w.total.average)+' average score.'),'Next step: verify incomplete weeks before drawing a conclusion.'].join('\n'))}>Draft weekly report</button>
   {draft&&<><Field label="Review report"><textarea rows={5} value={draft} onChange={e=>setDraft(e.target.value)}/></Field><Button onClick={()=>void exportWord('MOED exam report draft',draft).catch(e=>setExportError(String(e)))}>Download Word draft</Button></>}
  </>:<dl className="progress-dl">{report.rows.map(w=><div key={w.group}><dt>{w.group}<small>{w.progressed}/{w.entered} progressed</small></dt><dd>{pct(w.rate)}</dd></div>)}</dl>}
 </div>
 return <section className="workbook-editor" aria-label={label(workspace)}>
   <header className="workbook-command">
    {navigationControls}
    <h1>{label(workspace)}</h1>
    <div className="workbook-actions">
      <button className="quiet-button workbook-export" onClick={()=>void download()} disabled={working} aria-label="Download Excel"><Download size={17} aria-hidden/><span>{working?'Exporting…':'Download Excel'}</span></button>
      <button ref={analysisButton} className="quiet-button analysis-trigger" aria-expanded={analysis} onClick={()=>{update(latest.current);showAnalysis(v=>!v)}}><PanelRight size={17} aria-hidden/>Analysis</button>
    </div>
   </header>
   {exportError&&<div className="workbook-banner" role="alert">{exportError}<button className="icon-button" aria-label="Dismiss export error" onClick={()=>setExportError('')}><X size={16}/></button></div>}
   <div className="workbook-canvas">
    <div className="workbook-stage"><Workbook data={source} toolbarItems={['undo','redo','|','bold','italic']} showToolbar={!small} showFormulaBar showSheetTabs forceCalculation allowEdit onChange={update}/></div>
    {analysis&&!small&&<aside className="insight-panel" aria-label="Analysis"><div className="insight-head"><h2>Analysis</h2><button className="icon-button" aria-label="Close analysis" onClick={()=>{showAnalysis(false);analysisButton.current?.focus()}}><X size={17}/></button></div>{analysisBody}</aside>}
   </div>
   {small&&<Dialog.Root open={analysis} onOpenChange={showAnalysis}><Dialog.Portal><Dialog.Backdrop className="overlay"/><Dialog.Popup className="insight-mobile" finalFocus={analysisButton}>
    <div className="insight-head"><Dialog.Title>Analysis</Dialog.Title><Dialog.Close className="icon-button" aria-label="Close analysis"><X size={18}/></Dialog.Close></div>{analysisBody}
   </Dialog.Popup></Dialog.Portal></Dialog.Root>}
 </section>
}
