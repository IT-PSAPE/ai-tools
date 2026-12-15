import {useEffect,useRef,useState,type ComponentProps,type KeyboardEvent,type MutableRefObject,type ReactNode} from 'react'
import {Workbook,type WorkbookInstance} from '@fortune-sheet/react'
import '@fortune-sheet/react/dist/index.css'
import {Alert,Bar,Button,ChevronDown,ConfirmDialog,Dialog,Download,FileText,IconButton,Menu,MenuItem,MenuPopup,MessageSquare,PanelRight,Redo2,RotateCcw,Segmented,Stat,Undo2,X} from '@psape/ui'
import {EntryError,readDate,readMode,type Workspace} from '@psape/domain'
import {columns,headings,label,maxRows,sheets,validated,type Value} from './model'
import {dateLabel,exportWord,PageAlert,pct} from '../workspaces/workflow-utils'
import {EntryTable,blank,type Problem} from '../entry-table'
import {loadLocal,saveLocal} from '../local-data'

export type WorkbookSnapshot=ComponentProps<typeof Workbook>['data']
type Data=WorkbookSnapshot
/** Rows still being worked on (half-filled or not yet valid) and the view they were typed in. */
export type EntryDraft={rows:Value[][];view:'sheet'|'table'}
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
/** A row with some entry cells filled and some still empty is being typed, so it isn't checked or counted yet. */
export const partial=(row:Value[])=>!blank(row)&&row.some(v=>v===''||v==null)
const numericColumn=(app:Workspace,c:number)=>app==='moed'?c>=2:c>=1
/** Numbers typed as text (a table field keeps "57." while it's being typed) are read as numbers once checked. */
const normalize=(app:Workspace,row:Value[])=>row.map((v,c)=>numericColumn(app,c)&&typeof v==='string'&&/^\s*\d+(?:\.\d+)?\s*$/.test(v)?Number(v):v)
const toRows=(app:Workspace,data:Data)=>readSheet(app,data).rows
/** The Entries rows, with the sheet row each came from so a problem points at the row the person sees. */
function readSheet(app:Workspace,data:Data):{rows:Value[][];at:number[]}{
 const tab=data.find(s=>s.name==='Entries')
 if(!tab)throw Error('The Entries sheet is missing. Reset to the template to start again.')
 const col=columns(app)
 const grid:Map<number,Map<number,Value>>=new Map()
 const save=(r:number,c:number,cell:{v?:unknown; f?:string}|null|undefined)=>{
   if(!cell||c>=col.length)return
   // A formula counts by the value it works out to. Only one that gives no value is flagged.
   const value=cell.f?(typeof cell.v==='number'||typeof cell.v==='string'&&cell.v!==''?cell.v:{formula:cell.f.replace(/^=/,'')}):cell.v
   if(typeof value!=='number'&&typeof value!=='string'&&(!value||typeof value!=='object'||!('formula' in value)))return
   if(value==='')return
   if(r>maxRows)throw Error('The pilot supports 100 entry rows.')
   let line=grid.get(r);if(!line){line=new Map();grid.set(r,line)}
   // Week and Mode typed in a common way are stored in one form.
   if(app==='moed'&&r>0&&(c===0||c===1)&&(typeof value==='string'||typeof value==='number')){line.set(c,(c===0?readDate(String(value)):readMode(String(value)))??value as Value);return}
   line.set(c,r>0&&numericColumn(app,c)&&typeof value==='string'&&/^\d+(?:\.\d+)?$/.test(value.trim())?Number(value):value as Value)
 }
 if(tab.data?.length)tab.data.forEach((row,r)=>row?.forEach((cell,c)=>save(r,c,cell)))
 else tab.celldata?.forEach(cell=>save(cell.r,cell.c,cell.v))
 if(headings(app).some((k,i)=>grid.get(0)?.get(i)!==k))throw Error('The column headings on Entries changed. Undo your last change, or reset to the template.')
 const lines=[...grid.entries()].filter(([r])=>r>0).sort(([a],[b])=>a-b)
 return {rows:lines.map(([,row])=>col.map((_,i)=>row.get(i)??'')),at:lines.map(([r])=>r)}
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
const tableColumns=(app:Workspace)=>columns(app).map((key,i)=>({key,label:headings(app)[i],kind:key==='week'?'date' as const:key==='mode'?'mode' as const:(app==='moed'?i>=2:i>=1)?'number' as const:'text' as const}))
export function WorkbookPage({workspace,entryRows,onApply,draft=null,onDraft,snapshot,header,onAsk,onReset}:{workspace:Workspace;entryRows:Value[][];onApply:(rows:Value[][])=>void;draft?:EntryDraft|null;onDraft?:(draft:EntryDraft|null)=>void;snapshot:MutableRefObject<Data|undefined>;header:(actions:ReactNode)=>ReactNode;onAsk:(prompt:string)=>void;onReset:()=>void}){
 const [source,setSource]=useState(()=>snapshot.current?restore(snapshot.current):initial(workspace,draft?.view==='sheet'?draft.rows:entryRows))
 const [view,setView]=useState<'sheet'|'table'>(()=>draft?draft.view:loadLocal('workbook-view',workspace,(v):v is 'sheet'|'table'=>v==='sheet'||v==='table',()=>window.matchMedia('(max-width: 900px)').matches?'table':'sheet'))
 const [tableRows,setTableRows]=useState<Value[][]>(draft?.view==='table'?draft.rows:entryRows)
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
 // Only the entry cells on Entries are kept, so everything else in the sheet is read-only and says why when touched.
 const [locked,setLocked]=useState('')
 const activeSheet=useRef('Entries')
 const hooks=useRef({
  afterActivateSheet:(id:string)=>{activeSheet.current=id},
  beforeUpdateCell:(r:number,c:number)=>{
   if(activeSheet.current!=='Entries'){setLocked('The Summary sheet works itself out from Entries, so it can’t be edited.');return false}
   if(r===0){setLocked('The column headings stay as they are, so the entries can be read.');return false}
   if(c>=columns(workspace).length){setLocked('Only the entry columns are kept. Add notes in chat or in the exported workbook.');return false}
   return true
  },
  beforePaste:(selection?:{row:number[];column:number[]}[],content?:string)=>{
   if(activeSheet.current!=='Entries'){setLocked('The Summary sheet works itself out from Entries, so it can’t be edited.');return false}
   const at=selection?.[0],lines=(content??'').replace(/\r?\n$/,'').split(/\r?\n/),width=Math.max(1,...lines.map(l=>l.split('\t').length))
   if(at&&at.row[0]===0){setLocked('The column headings stay as they are. Paste into the rows under them.');return false}
   if(at&&at.column[0]+Math.max(width,at.column[1]-at.column[0]+1)>columns(workspace).length){setLocked('Only the entry columns are kept, so this paste would go past them.');return false}
   return true
  },
  beforeAddSheet:()=>{setLocked('This workbook keeps two sheets: Entries and Summary.');return false},
  beforeDeleteSheet:()=>{setLocked('This workbook keeps two sheets: Entries and Summary.');return false},
  beforeUpdateSheetName:()=>false,
 }).current
 const book=useRef<WorkbookInstance>(null)
 // Delete and Backspace clear cells without asking the sheet's hooks, so the locked cells are guarded here too.
 const guardKeys=(e:KeyboardEvent<HTMLDivElement>)=>{
   if(e.key!=='Delete'&&e.key!=='Backspace')return
   const box=e.currentTarget.querySelector<HTMLElement>('.luckysheet-input-box')
   if(box&&box.style.zIndex!=='-1'&&box.style.zIndex!=='')return
   const why=activeSheet.current!=='Entries'?'The Summary sheet works itself out from Entries, so it can’t be cleared.'
    :book.current?.getSelection()?.some(s=>s.row[0]===0)?'The column headings stay as they are. Select the rows under them to clear entries.':''
   if(why){e.preventDefault();e.stopPropagation();setLocked(why)}
 }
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
 const [pending,setPending]=useState(0)
 /** Check the finished rows. Rows still being typed are left out, and a problem names the row the person sees. */
 const check=(rows:Value[][],rowNumber:(i:number)=>number)=>{
   const done=rows.map((row,i)=>({row,i})).filter(({row})=>!blank(row)&&!partial(row)),entries=done.map(d=>normalize(workspace,d.row))
   const waiting=rows.filter(partial).length
   if(!entries.length&&waiting)return {entries:null,problem:null,waiting}
   try{validated(workspace,entries);return {entries,problem:null,waiting}}
   catch(e){return {entries:null,problem:problemOf(e,n=>rowNumber(done[n-1]?.i??n-1)),waiting}}
 }
 const apply=(entries:Value[][])=>{const key=JSON.stringify(entries);if(key!==latestValid.current){latestValid.current=key;setLocked('');onApply(entries)}}
 const readCurrent=()=>{const rows=toRows(workspace,latest.current).filter(r=>!partial(r)).map(r=>normalize(workspace,r));validated(workspace,rows);return rows}
 const update=(next:Data)=>{
   latest.current=next;snapshot.current=next
   let read:{rows:Value[][];at:number[]}
   // A sheet whose headings changed can't be read as rows. The banner explains how to fix it.
   try{read=readSheet(workspace,next)}catch(e){setProblem(problemOf(e,n=>n+1));return}
   const result=check(read.rows,i=>read.at[i]+1)
   setPending(result.waiting);setProblem(result.problem)
   if(result.entries)apply(result.entries)
   // Keep what was typed so a reload doesn't drop it.
   onDraft?.(result.problem||result.waiting?{rows:read.rows,view:'sheet'}:null)
 }
 const editTable=(rows:Value[][])=>{
   // The table now holds the entries, so a sheet kept from earlier can't bring older values back.
   setTableRows(rows);snapshot.current=undefined
   const result=check(rows,i=>i+1)
   setPending(result.waiting);setProblem(result.problem)
   if(result.entries)apply(result.entries)
   onDraft?.(result.problem||result.waiting||rows.some(blank)?{rows,view:'table'}:null)
 }
 const switchView=(next:'sheet'|'table')=>{
   if(next===view)return
   if(next==='table'){
     let rows:Value[][]
     // A sheet that can't be read as rows stays a sheet, so nothing typed there is dropped.
     try{rows=toRows(workspace,latest.current)}catch(e){setProblem(problemOf(e,n=>n+1));return}
     editTable(rows)
   }
   else{
     // The sheet now holds the rows, so the table's draft and its row numbers no longer apply.
     const fresh=initial(workspace,tableRows.filter(r=>!blank(r)).map(r=>normalize(workspace,r)));onDraft?.(null);setProblem(null);setSource(fresh);setView(next);update(fresh);return
   }
   setView(next)
 }
 useEffect(()=>{saveLocal('workbook-view',workspace,view)},[workspace,view])
 // Reopening with a saved draft shows its problem straight away.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 useEffect(()=>{if(draft?.view==='table')editTable(draft.rows);else if(draft)update(source)},[])
 const download=async()=>{
   setWorking(true);setExportError('')
   try{await downloadXlsx(workspace,view==='table'?(()=>{const rows=tableRows.filter(r=>!blank(r)&&!partial(r)).map(r=>normalize(workspace,r));validated(workspace,rows);return rows})():readCurrent())}
   catch(e){setExportError(e instanceof Error?e.message:'The workbook couldn’t be exported.')}
   finally{setWorking(false)}
 }
 const exportReport=()=>{
   const lines=report.kind==='exam'
    ?['DRAFT · Requires lead review',...report.rows.map(w=>dateLabel(w.week)+': '+w.total.participated+' of '+w.total.eligible+' took part ('+pct(w.total.rate)+'); average score '+pct(w.total.average)+'.'+(w.partial?' One participation mode is missing.':''))]
    :['DRAFT · Requires lead review',...report.rows.map(g=>g.group+': '+g.progressed+' of '+g.entered+' progressed ('+pct(g.rate)+').')]
   void exportWord(report.kind==='exam'?'MOED exam report':'MoEV progression report',lines.join('\n')).catch(()=>setExportError('The report couldn’t be downloaded. Try again.'))
 }
 const viewSwitch=<Segmented label="Entry view" value={view} onChange={switchView} options={[{value:'sheet',label:'Sheet'},{value:'table',label:'Table'}]}/>
 const groups=report.kind==='progress'?report.rows.slice(0,-1):[]
 const all=report.kind==='progress'?report.rows.at(-1):undefined
 const analysisBody=<div className="insight-body">
  {issue&&<Alert>These figures are from the last valid entries. They update once the problem above is fixed.</Alert>}
  {pending>0&&<p className="insight-note">{pending===1?'One row is':pending+' rows are'} still being filled in, so {pending===1?'it isn’t':'they aren’t'} counted yet.</p>}
  {report.kind==='exam'?<>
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
    {!small&&viewSwitch}
    {view==='sheet'&&<><IconButton label="Undo" onClick={()=>book.current?.handleUndo()}><Undo2 size={16} aria-hidden/></IconButton><IconButton label="Redo" onClick={()=>book.current?.handleRedo()}><Redo2 size={16} aria-hidden/></IconButton></>}
    <Button variant="ghost" aria-label="Ask about this" onClick={()=>onAsk(report.kind==='exam'?'Compare exam participation and scores for the latest two weeks and suggest next actions.':'Summarise progression for each group and the whole church, and what to look at next.')}><MessageSquare size={15} aria-hidden/><span className="hide-sm">Ask about this</span></Button>
    <Button variant="ghost" aria-label="Reset to template" onClick={()=>setResetting(true)}><RotateCcw size={15} aria-hidden/><span className="hide-sm">Reset</span></Button>
    <Menu.Root>
     <Menu.Trigger className="ui-btn" data-variant="secondary" aria-label="Export" disabled={working}><Download size={15} aria-hidden/><span className="hide-sm">{working?'Exporting…':'Export'}</span><ChevronDown size={14} aria-hidden className="hide-sm"/></Menu.Trigger>
     <MenuPopup align="end">
      {issue&&<div className="ui-menu-label">Fix the entries to export</div>}
      <MenuItem disabled={!!issue} onClick={exportReport}><FileText size={16} aria-hidden/>Report<span className="menu-meta">Word</span></MenuItem>
      <MenuItem disabled={!!issue} onClick={()=>void download()}><Download size={16} aria-hidden/>Workbook<span className="menu-meta">Excel</span></MenuItem>
     </MenuPopup>
    </Menu.Root>
    <IconButton ref={analysisButton} label={analysis?'Hide analysis':'Show analysis'} aria-pressed={analysis} onClick={()=>{if(view==='sheet')update(latest.current);showAnalysis(v=>!v)}}><PanelRight size={16} aria-hidden/></IconButton>
   </>)}
   {issue&&<PageAlert tone="warn" action={view==='sheet'&&problem?.row===undefined?<Button variant="secondary" size="sm" onClick={()=>setResetting(true)}><RotateCcw size={14} aria-hidden/>Reset to template</Button>:undefined}><span id="entry-problem">{issue}</span></PageAlert>}
   {locked&&!issue&&<PageAlert tone="warn" onDismiss={()=>setLocked('')}>{locked}</PageAlert>}
   {exportError&&<PageAlert onDismiss={()=>setExportError('')}>{exportError}</PageAlert>}
   <ConfirmDialog open={resetting} danger title="Reset the workbook?" confirm="Reset workbook" text="Your entries are replaced with the pilot template. Export the workbook first if you need a copy." onConfirm={onReset} onClose={()=>setResetting(false)}/>
   <div className="workbook-canvas">
    <div className="workbook-main">
     {small&&<div className="workbook-bar">{viewSwitch}</div>}
     {view==='table'?<EntryTable columns={tableColumns(workspace)} rows={tableRows} onRows={editTable} problem={problem??undefined} maxRows={maxRows}/>:
     <div className="workbook-stage" onKeyDownCapture={guardKeys}><Workbook ref={book} data={source} toolbarItems={['undo','redo']} cellContextMenu={['copy','paste']} headerContextMenu={['copy','paste']} showToolbar={false} showFormulaBar showSheetTabs forceCalculation allowEdit hooks={hooks} onChange={update}/></div>}
    </div>
    {analysis&&!small&&<aside className="insight-panel" aria-label="Analysis"><div className="insight-head"><h2>Analysis</h2><IconButton size="sm" label="Close analysis" onClick={()=>{showAnalysis(false);analysisButton.current?.focus()}}><X size={16} aria-hidden/></IconButton></div>{analysisBody}</aside>}
   </div>
   {small&&<Dialog.Root open={analysis} onOpenChange={showAnalysis}><Dialog.Portal><Dialog.Backdrop className="ui-backdrop"/><Dialog.Popup className="sheet" finalFocus={analysisButton}>
    <div className="insight-head"><Dialog.Title className="sheet-title">Analysis</Dialog.Title><Dialog.Close className="ui-icon-btn" aria-label="Close analysis"><X size={16} aria-hidden/></Dialog.Close></div>{analysisBody}
   </Dialog.Popup></Dialog.Portal></Dialog.Root>}
 </section>
}
