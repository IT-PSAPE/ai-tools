import {useEffect,useRef,useState,type ComponentProps,type MutableRefObject,type ReactNode} from 'react'
import {Workbook} from '@fortune-sheet/react'
import '@fortune-sheet/react/dist/index.css'
import {Alert,Bar,Button,ConfirmDialog,Dialog,Download,FileText,IconButton,MessageSquare,PanelRight,RotateCcw,Stat,X} from '@psape/ui'
import type { Workspace } from '@psape/domain'
import {columns,headings,label,sheets,validated,type Value} from './model'
import {dateLabel,exportWord,PageAlert,pct} from '../workspaces/workflow-utils'

export type WorkbookSnapshot=ComponentProps<typeof Workbook>['data']
type Data=WorkbookSnapshot
const maxRows=100
function initial(app:Workspace,rows:Value[][]):Data{
 return sheets(app,rows).map(({name,rows},order)=>({name,id:name,order,status:order===0?1:0,row:101,column:40,config:{columnlen:Object.fromEntries((order===0?[112,116,94,114,94,112]:[190,115]).map((w,i)=>[i,w]))},luckysheet_select_save:[{row:[0,0],column:[0,0],row_focus:0,column_focus:0}],
   calcChain:rows.flatMap((row,r)=>row.flatMap((value,c)=>typeof value==='object'?[{r,c,id:name}]:[])),
   celldata:rows.flatMap((row,r)=>row.map((value,c)=>({r,c,v:typeof value==='object'?{f:'='+value.formula,v:value.result,m:String(value.result??''),ff:'Arial'}:{
     v:value,m:String(value),ff:'Arial',...(r===0?{bg:app==='moed'?'#e5edfa':'#e2f0dc',bl:1 as const}:{})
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
 if(!tab)throw Error('The Entries sheet is missing. Reset to the template to start again.')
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
 if(headings(app).some((k,i)=>grid.get(0)?.get(i)!==k))throw Error('The column headings on Entries changed. Put back the original headings, or reset to the template.')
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
export function WorkbookPage({workspace,entryRows,onApply,snapshot,header,onAsk,onReset}:{workspace:Workspace;entryRows:Value[][];onApply:(rows:Value[][])=>void;snapshot:MutableRefObject<Data|undefined>;header:(actions:ReactNode)=>ReactNode;onAsk:(prompt:string)=>void;onReset:()=>void}){
 const [source]=useState(()=>snapshot.current?restore(snapshot.current):initial(workspace,entryRows))
 const [analysis,showAnalysis]=useState(()=>!window.matchMedia('(max-width: 900px)').matches)
 const [resetting,setResetting]=useState(false)
 const [small,setSmall]=useState(()=>window.matchMedia('(max-width: 900px)').matches)
 const [issue,setIssue]=useState('')
 const [exportError,setExportError]=useState('')
 const [working,setWorking]=useState(false)
 const latest=useRef(source)
 const latestValid=useRef(JSON.stringify(entryRows))
 const analysisButton=useRef<HTMLButtonElement>(null)
 useEffect(()=>{
   const mq=window.matchMedia('(max-width: 900px)')
   const update=()=>{setSmall(mq.matches);if(mq.matches)showAnalysis(false)}
   if(mq.matches)showAnalysis(false)
   mq.addEventListener('change',update)
   return()=>mq.removeEventListener('change',update)
 },[])
 const report=validated(workspace,entryRows)
 const [earlier,recent]=report.kind==='exam'?(report.rows.length===2?report.rows:[undefined,report.rows[0]]):[]
 const complete=!!(earlier&&recent&&!earlier.partial&&!recent.partial)
 const change=(a:number|null|undefined,b:number|null|undefined)=>complete&&a!=null&&b!=null?Math.round((a-b)*10)/10:null
 const readCurrent=()=>{const rows=toRows(workspace,latest.current);validated(workspace,rows);return rows}
 const update=(next:Data)=>{
   latest.current=next;snapshot.current=next
   try{
     const rows=readCurrent(),key=JSON.stringify(rows)
     if(key!==latestValid.current){latestValid.current=key;onApply(rows)}
     setIssue('')
   }catch(e){setIssue(e instanceof Error?e.message:'Check the entries.')}
 }
 const download=async()=>{
   setWorking(true);setExportError('')
   try{await downloadXlsx(workspace,readCurrent())}
   catch(e){setExportError(e instanceof Error?e.message:'The workbook couldn’t be exported.')}
   finally{setWorking(false)}
 }
 const exportReport=()=>{
   const lines=report.kind==='exam'
    ?['DRAFT · Requires lead review',...report.rows.map(w=>dateLabel(w.week)+': '+w.total.participated+' of '+w.total.eligible+' took part ('+pct(w.total.rate)+'); average score '+pct(w.total.average)+'.'+(w.partial?' One participation mode is missing.':''))]
    :['DRAFT · Requires lead review',...report.rows.map(g=>g.group+': '+g.progressed+' of '+g.entered+' progressed ('+pct(g.rate)+').')]
   void exportWord(report.kind==='exam'?'MOED exam report':'MoEV progression report',lines.join('\n')).catch(()=>setExportError('The report couldn’t be downloaded. Try again.'))
 }
 const groups=report.kind==='progress'?report.rows.slice(0,-1):[]
 const all=report.kind==='progress'?report.rows.at(-1):undefined
 const analysisBody=<div className="insight-body">
  {issue?<Alert>The analysis shows the last valid entries until this is fixed.</Alert>:report.kind==='exam'?<>
   {recent&&<div className="insight-stats">
    <Stat label="Participation" value={pct(recent.total.rate)} delta={change(recent.total.rate,earlier?.total.rate)} note={recent.total.participated+' of '+recent.total.eligible}/>
    <Stat label="Average score" value={pct(recent.total.average)} delta={change(recent.total.average,earlier?.total.average)} note={recent.total.graded+' graded'}/>
   </div>}
   {!complete&&<p className="insight-note">Enter both modes for two weeks to compare them.</p>}
   {[...report.rows].reverse().map(w=><section key={w.week} className="insight-week">
    <h3>Week of {dateLabel(w.week)}</h3>
    {w.modes.map(m=><div key={m.mode} className="meter-row"><span>{m.mode==='online'?'Online':'In person'}</span><Bar value={m.rate} label={(m.mode==='online'?'Online':'In person')+' participation'}/><strong>{m.participated}/{m.eligible}</strong></div>)}
    {w.partial&&<p className="insight-note">One participation mode hasn’t been entered.</p>}
   </section>)}
  </>:<>
   {all&&<div className="insight-stats one"><Stat label="Progressed, all groups" value={pct(all.rate)} note={all.progressed+' of '+all.entered}/></div>}
   <section className="insight-week"><h3>By group</h3>
    {groups.map(g=><div key={g.group} className="meter-row"><span>{g.group}</span><Bar value={g.rate} label={g.group+' progressed'}/><strong>{pct(g.rate)}</strong></div>)}
   </section>
  </>}
 </div>
 return <section className="work workbook" aria-label={label(workspace)}>
   {header(<>
    <Button variant="ghost" aria-label="Ask about this" onClick={()=>onAsk(report.kind==='exam'?'Compare exam participation and scores for the latest two weeks and suggest next actions.':'Summarise progression for each group and the whole church, and what to look at next.')}><MessageSquare size={15} aria-hidden/><span className="hide-sm">Ask about this</span></Button>
    <Button variant="secondary" aria-label="Export report" onClick={exportReport}><FileText size={15} aria-hidden/><span className="hide-sm">Export report</span></Button>
    <Button variant="secondary" aria-label="Download Excel" onClick={()=>void download()} disabled={working}><Download size={15} aria-hidden/><span className="hide-sm">{working?'Exporting…':'Download Excel'}</span></Button>
    <Button ref={analysisButton} variant="secondary" aria-label="Analysis" aria-pressed={analysis} onClick={()=>{update(latest.current);showAnalysis(v=>!v)}}><PanelRight size={15} aria-hidden/><span className="hide-sm">Analysis</span></Button>
   </>)}
   {issue&&<PageAlert tone="warn" action={<Button variant="secondary" size="sm" onClick={()=>setResetting(true)}><RotateCcw size={14} aria-hidden/>Reset to template</Button>}>{issue}</PageAlert>}
   {exportError&&<PageAlert onDismiss={()=>setExportError('')}>{exportError}</PageAlert>}
   <ConfirmDialog open={resetting} danger title="Reset the workbook?" confirm="Reset workbook" text="Your entries are replaced with the pilot template. Download Excel first if you need a copy." onConfirm={onReset} onClose={()=>setResetting(false)}/>
   <div className="workbook-canvas">
    <div className="workbook-stage"><Workbook data={source} toolbarItems={['undo','redo','|','bold','italic']} showToolbar={!small} showFormulaBar showSheetTabs forceCalculation allowEdit onChange={update}/></div>
    {analysis&&!small&&<aside className="insight-panel" aria-label="Analysis"><div className="insight-head"><h2>Analysis</h2><IconButton size="sm" label="Close analysis" onClick={()=>{showAnalysis(false);analysisButton.current?.focus()}}><X size={16} aria-hidden/></IconButton></div>{analysisBody}</aside>}
   </div>
   {small&&<Dialog.Root open={analysis} onOpenChange={showAnalysis}><Dialog.Portal><Dialog.Backdrop className="ui-backdrop"/><Dialog.Popup className="sheet" finalFocus={analysisButton}>
    <div className="insight-head"><Dialog.Title className="sheet-title">Analysis</Dialog.Title><Dialog.Close className="ui-icon-btn" aria-label="Close analysis"><X size={16} aria-hidden/></Dialog.Close></div>{analysisBody}
   </Dialog.Popup></Dialog.Portal></Dialog.Root>}
 </section>
}
