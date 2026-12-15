import {useEffect,useRef,useState,type ComponentProps,type MutableRefObject,type ReactNode} from 'react'
import {Workbook} from '@fortune-sheet/react'
import '@fortune-sheet/react/dist/index.css'
import {Alert,Bar,Button,ChevronDown,ConfirmDialog,Dialog,Download,FileText,IconButton,Input,Menu,MenuItem,MenuPopup,MessageSquare,PanelRight,Plus,RotateCcw,Segmented,Stat,Trash2,X} from '@psape/ui'
import {EntryError,type Workspace} from '@psape/domain'
import {columns,headings,label,sheets,validated,type Value} from './model'
import {dateLabel,exportWord,PageAlert,pct} from '../workspaces/workflow-utils'

export type WorkbookSnapshot=ComponentProps<typeof Workbook>['data']
type Data=WorkbookSnapshot
const maxRows=100
type Problem={message:string;row?:number;field?:string}
const blank=(row:Value[])=>row.every(v=>v===''||v==null)
/** Read a validation error and point it at the row the person sees: a table row, or a sheet row under the headings. */
function problemOf(e:unknown,rowNumber:(entry:number)=>number):Problem{
 if(e instanceof EntryError&&e.row){const row=rowNumber(e.row);return {message:e.message.replace(/^Row \d+:/,'Row '+row+':'),row,field:e.field}}
 return {message:e instanceof Error?e.message:'Check the entries.'}
}
const token=(name:string,fallback:string)=>{try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim()||fallback}catch{return fallback}}
function initial(app:Workspace,rows:Value[][]):Data{
 return sheets(app,rows).map(({name,rows},order)=>({name,id:name,order,status:order===0?1:0,row:101,column:40,config:{columnlen:Object.fromEntries((order===0?[112,116,94,114,94,112]:[190,115]).map((w,i)=>[i,w]))},luckysheet_select_save:[{row:[0,0],column:[0,0],row_focus:0,column_focus:0}],
   calcChain:rows.flatMap((row,r)=>row.flatMap((value,c)=>typeof value==='object'?[{r,c,id:name}]:[])),
   celldata:rows.flatMap((row,r)=>row.map((value,c)=>({r,c,v:typeof value==='object'?{f:'='+value.formula,v:value.result,m:String(value.result??'')}:{
     v:value,m:String(value),...(r===0?{bg:token('--accent-soft',app==='moed'?'#e5edfa':'#e2f0dc'),bl:1 as const}:{})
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
/** The same entries as an HTML table with labelled inputs, for screen readers, keyboards and phones. */
function EntryTable({workspace,rows,onRows,problem}:{workspace:Workspace;rows:Value[][];onRows:(rows:Value[][])=>void;problem?:Problem}){
 const heads=headings(workspace),keys=columns(workspace),numeric=(c:number)=>workspace==='moed'?c>=2:c>=1
 const set=(r:number,c:number,raw:string)=>onRows(rows.map((row,i)=>i!==r?row:row.map((v,j)=>j!==c?v:numeric(c)&&raw.trim()!==''&&Number.isFinite(Number(raw))?Number(raw):raw)))
 const cell=(row:Value[],r:number,c:number)=>{
  const h=heads[c],value=typeof row[c]==='object'?'':String(row[c]??''),invalid=problem?.row===r+1&&problem.field===keys[c]
  const common={'aria-label':h+', row '+(r+1),'aria-invalid':invalid||undefined,'aria-describedby':invalid?'entry-problem':undefined}
  if(keys[c]==='week')return <Input className="cell-input" type="date" {...common} value={value} onChange={e=>set(r,c,e.target.value)}/>
  if(keys[c]==='mode')return <select className="ui-input cell-input" {...common} value={value} onChange={e=>set(r,c,e.target.value)}>
   <option value="" disabled>Choose</option><option value="in-person">In person</option><option value="online">Online</option></select>
  return <Input className="cell-input" {...common} inputMode={numeric(c)?'decimal':undefined} value={value} onChange={e=>set(r,c,e.target.value)}/>
 }
 return <div className="entry-table">
  <div className="table-scroll"><table className="ui-table">
   <caption className="sr-only">Entries</caption>
   <thead><tr>{heads.map(h=><th key={h} scope="col">{h}</th>)}<th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
   <tbody>{rows.map((row,r)=><tr key={r} data-blank={blank(row)||undefined}>{heads.map((h,c)=><td key={h}>{cell(row,r,c)}</td>)}
    <td><IconButton size="sm" label={'Remove row '+(r+1)} disabled={rows.length<=1} onClick={()=>onRows(rows.filter((_,i)=>i!==r))}><Trash2 size={15} aria-hidden/></IconButton></td></tr>)}</tbody>
  </table></div>
  <div className="entry-foot">
   <Button variant="ghost" size="sm" disabled={rows.length>=maxRows} onClick={()=>onRows([...rows,heads.map(()=>'')])}><Plus size={15} aria-hidden/>Add row</Button>
   {rows.some(blank)&&<span className="entry-hint">Empty rows are left out until you fill them in.</span>}
  </div>
 </div>
}
export function WorkbookPage({workspace,entryRows,onApply,snapshot,header,onAsk,onReset}:{workspace:Workspace;entryRows:Value[][];onApply:(rows:Value[][])=>void;snapshot:MutableRefObject<Data|undefined>;header:(actions:ReactNode)=>ReactNode;onAsk:(prompt:string)=>void;onReset:()=>void}){
 const [source,setSource]=useState(()=>snapshot.current?restore(snapshot.current):initial(workspace,entryRows))
 const [view,setView]=useState<'sheet'|'table'>(()=>window.matchMedia('(max-width: 900px)').matches?'table':'sheet')
 const [tableRows,setTableRows]=useState<Value[][]>(entryRows)
 const [analysis,showAnalysis]=useState(()=>!window.matchMedia('(max-width: 900px)').matches)
 const [resetting,setResetting]=useState(false)
 const [small,setSmall]=useState(()=>window.matchMedia('(max-width: 900px)').matches)
 const [problem,setProblem]=useState<Problem|null>(null)
 const issue=problem?.message??''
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
     setProblem(null)
   }catch(e){setProblem(problemOf(e,n=>n+1))}
 }
 const editTable=(rows:Value[][])=>{
   setTableRows(rows)
   const filled=rows.map((row,i)=>({row,i})).filter(({row})=>!blank(row))
   try{const entries=filled.map(f=>f.row);validated(workspace,entries);const key=JSON.stringify(entries);if(key!==latestValid.current){latestValid.current=key;onApply(entries)};setProblem(null)}
   catch(e){setProblem(problemOf(e,n=>(filled[n-1]?.i??n-1)+1))}
 }
 const switchView=(next:'sheet'|'table')=>{
   if(next===view)return
   if(next==='table'){let rows:Value[][];try{rows=toRows(workspace,latest.current)}catch{rows=JSON.parse(latestValid.current)};editTable(rows)}
   else{const fresh=initial(workspace,tableRows.filter(r=>!blank(r)));snapshot.current=undefined;latest.current=fresh;setSource(fresh)}
   setView(next)
 }
 const download=async()=>{
   setWorking(true);setExportError('')
   try{await downloadXlsx(workspace,view==='table'?(()=>{const rows=tableRows.filter(r=>!blank(r));validated(workspace,rows);return rows})():readCurrent())}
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
    <Menu.Root>
     <Menu.Trigger className="ui-btn" data-variant="secondary" aria-label="Export" disabled={working}><Download size={15} aria-hidden/><span className="hide-sm">{working?'Exporting…':'Export'}</span><ChevronDown size={14} aria-hidden className="hide-sm"/></Menu.Trigger>
     <MenuPopup align="end">
      {issue&&<div className="ui-menu-label">Fix the entries to export</div>}
      <MenuItem disabled={!!issue} onClick={exportReport}><FileText size={16} aria-hidden/>Report<span className="menu-meta">Word</span></MenuItem>
      <MenuItem disabled={!!issue} onClick={()=>void download()}><Download size={16} aria-hidden/>Workbook<span className="menu-meta">Excel</span></MenuItem>
      <Menu.Separator className="ui-menu-sep"/>
      <MenuItem onClick={()=>setResetting(true)}><RotateCcw size={16} aria-hidden/>Reset to template</MenuItem>
     </MenuPopup>
    </Menu.Root>
    <Button ref={analysisButton} variant="secondary" aria-label="Analysis" aria-pressed={analysis} onClick={()=>{if(view==='sheet')update(latest.current);showAnalysis(v=>!v)}}><PanelRight size={15} aria-hidden/><span className="hide-sm">Analysis</span></Button>
   </>)}
   {issue&&<PageAlert tone="warn" action={view==='sheet'&&problem?.row===undefined?<Button variant="secondary" size="sm" onClick={()=>setResetting(true)}><RotateCcw size={14} aria-hidden/>Reset to template</Button>:undefined}><span id="entry-problem">{issue}</span></PageAlert>}
   {exportError&&<PageAlert onDismiss={()=>setExportError('')}>{exportError}</PageAlert>}
   <ConfirmDialog open={resetting} danger title="Reset the workbook?" confirm="Reset workbook" text="Your entries are replaced with the pilot template. Export the workbook first if you need a copy." onConfirm={onReset} onClose={()=>setResetting(false)}/>
   <div className="workbook-canvas">
    <div className="workbook-main">
     <div className="workbook-bar"><Segmented label="Entry view" value={view} onChange={switchView} options={[{value:'sheet',label:'Sheet'},{value:'table',label:'Table'}]}/></div>
     {view==='table'?<EntryTable workspace={workspace} rows={tableRows} onRows={editTable} problem={problem??undefined}/>:
     <div className="workbook-stage"><Workbook data={source} toolbarItems={['undo','redo','|','bold','italic']} showToolbar={!small} showFormulaBar showSheetTabs forceCalculation allowEdit onChange={update}/></div>}
    </div>
    {analysis&&!small&&<aside className="insight-panel" aria-label="Analysis"><div className="insight-head"><h2>Analysis</h2><IconButton size="sm" label="Close analysis" onClick={()=>{showAnalysis(false);analysisButton.current?.focus()}}><X size={16} aria-hidden/></IconButton></div>{analysisBody}</aside>}
   </div>
   {small&&<Dialog.Root open={analysis} onOpenChange={showAnalysis}><Dialog.Portal><Dialog.Backdrop className="ui-backdrop"/><Dialog.Popup className="sheet" finalFocus={analysisButton}>
    <div className="insight-head"><Dialog.Title className="sheet-title">Analysis</Dialog.Title><Dialog.Close className="ui-icon-btn" aria-label="Close analysis"><X size={16} aria-hidden/></Dialog.Close></div>{analysisBody}
   </Dialog.Popup></Dialog.Portal></Dialog.Root>}
 </section>
}
