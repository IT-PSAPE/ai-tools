import {useState} from 'react'
import {Button,IconButton,Input,Plus,Trash2,Undo2} from '@psape/ui'

export type Cell=number|string|{formula:string;result?:number|string}
export type Problem={message:string;row?:number;field?:string}
export type EntryColumn={key:string;label:string;kind:'text'|'number'|'date'|'mode'}
export const blank=(row:Cell[])=>row.every(v=>v===''||v==null)

/** Rows as an HTML table with labelled inputs, for screen readers, keyboards and phones. Dates use a date field and Mode a choice. */
export function EntryTable({columns,rows,onRows,problem,maxRows=100,caption='Entries'}:{columns:EntryColumn[];rows:Cell[][];onRows:(rows:Cell[][])=>void;problem?:Problem;maxRows?:number;caption?:string}){
 // A removed row can be put back until the next change.
 const [removed,setRemoved]=useState<{row:Cell[];at:number}|null>(null)
 const change=(next:Cell[][])=>{setRemoved(null);onRows(next)}
 const remove=(r:number)=>{const row=rows[r];onRows(rows.filter((_,i)=>i!==r));setRemoved(blank(row)?null:{row,at:r})}
 // What's typed is kept as typed (so "57." can become "57.5"), and read as a number when the rows are checked.
 const set=(r:number,c:number,raw:string)=>change(rows.map((row,i)=>i!==r?row:row.map((v,j)=>j!==c?v:raw)))
 const filling=(row:Cell[])=>!blank(row)&&row.some(v=>v===''||v==null)
 const cell=(row:Cell[],r:number,c:number)=>{
  const col=columns[c],raw=row[c],formula=typeof raw==='object'&&raw!==null,value=formula?String(raw.result??''):String(raw??'')
  const invalid=problem?.row===r+1&&(!problem.field||problem.field===col.key)
  const common={title:formula?'Worked out by a formula in the sheet. Type a number to replace it.':undefined,'aria-label':col.label+', row '+(r+1),'aria-invalid':invalid||undefined,'aria-describedby':invalid?'entry-problem':undefined}
  if(col.kind==='date')return <Input className="cell-input" type="date" {...common} value={value} onChange={e=>set(r,c,e.target.value)}/>
  if(col.kind==='mode')return <select className="ui-input cell-input" {...common} value={value} onChange={e=>set(r,c,e.target.value)}>
   <option value="" disabled>Choose</option><option value="in-person">In person</option><option value="online">Online</option></select>
  return <Input className="cell-input" {...common} inputMode={col.kind==='number'?'decimal':undefined} value={value} onChange={e=>set(r,c,e.target.value)}/>
 }
 return <div className="entry-table"><div className="entry-card">
  <div className="table-scroll"><table className="ui-table">
   <caption className="sr-only">{caption}</caption>
   <thead><tr>{columns.map(c=><th key={c.key} scope="col">{c.label}</th>)}<th scope="col"><span className="sr-only">Remove</span></th></tr></thead>
   <tbody>{rows.map((row,r)=><tr key={r} data-blank={blank(row)||undefined} data-filling={filling(row)||undefined}>{columns.map((c,i)=><td key={c.key}>{cell(row,r,i)}</td>)}
    <td><IconButton size="sm" label={'Remove row '+(r+1)} disabled={rows.length<=1} onClick={()=>remove(r)}><Trash2 size={15} aria-hidden/></IconButton></td></tr>)}</tbody>
  </table></div>
  <div className="entry-foot">
   <Button variant="ghost" size="sm" disabled={rows.length>=maxRows} onClick={()=>change([...rows,columns.map(()=>'')])}><Plus size={15} aria-hidden/>Add row</Button>
   {removed&&<span className="entry-removed" role="status">Row {removed.at+1} removed.<Button variant="ghost" size="sm" onClick={()=>{onRows([...rows.slice(0,removed.at),removed.row,...rows.slice(removed.at)]);setRemoved(null)}}><Undo2 size={14} aria-hidden/>Undo</Button></span>}
   {rows.some(r=>blank(r)||filling(r))&&<span className="entry-hint">Rows are counted once every column has a value.</span>}
  </div>
 </div></div>
}
