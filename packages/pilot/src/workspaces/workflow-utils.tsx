import {useEffect,useRef,useState} from 'react'
import Papa from 'papaparse'
import {Alert,Button,Dialog,Field,IconButton,TextArea,X} from '@psape/ui'
import type {ReactNode} from 'react'

/** The one place a work page reports a problem: a full-width strip under the page header. */
export function PageAlert({children,tone='danger',action,onDismiss}:{children:ReactNode;tone?:'danger'|'warn'|'ok';action?:ReactNode;onDismiss?:()=>void}){
  return <div className="work-banner" data-tone={tone}><Alert tone={tone==='warn'?undefined:tone} polite={tone!=='danger'}>{children}</Alert>{action}
    {onDismiss&&<IconButton size="sm" label="Dismiss" onClick={onDismiss}><X size={15} aria-hidden/></IconButton>}</div>
}
export const pct=(n:number|null)=>n===null?'—':(Math.round(n*10)/10).toFixed(1)+'%'
export const dateLabel=(iso:string)=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
export function parseCsv<T>(csv:string,validate:(r:Record<string,string>[])=>T,headers?:Record<string,string>):T {
  if(csv.length>250_000) throw Error('Use a CSV under 250 KB.')
  const result=Papa.parse<Record<string,string>>(csv,{header:true,skipEmptyLines:'greedy',transformHeader:h=>{const k=h.trim();return headers?.[k.toLowerCase()]??k}})
  if(!result.data.length) throw Error('The CSV needs a header row and at least one data row.')
  const bad=result.errors[0]
  if(bad) throw Error(`Line ${bad.row!=null?bad.row+2:'?'} of the CSV couldn’t be read. Check its commas and quote marks.`)
  const fields=result.meta.fields??[]
  const missing=headers?[...new Set(Object.values(headers))].filter(k=>!fields.includes(k)):[]
  const name=(k:string)=>{const h=Object.entries(headers??{}).find(([,v])=>v===k)?.[0]??k;return '“'+h[0].toUpperCase()+h.slice(1)+'”'}
  if(missing.length) throw Error('The CSV is missing '+(missing.length===1?'the column ':'the columns ')+missing.map(name).join(', ')+'.')
  // Number problems by the line people see in the file: the header is line 1.
  try{return validate(result.data)}catch(e){
    if(e instanceof Error&&/^Row \d+:/.test(e.message))throw Error(e.message.replace(/^Row (\d+):/,(_,n)=>'Line '+(Number(n)+1)+':'))
    throw e
  }
}

export function downloadText(name:string,text:string){
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv'}))
  const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}

export async function exportWord(title:string,body:string) {
  const {Document,HeadingLevel,Packer,Paragraph}=await import('docx')
  const file=new Document({sections:[{children:[new Paragraph({text:title,heading:HeadingLevel.TITLE}),...body.split('\n').map(text=>new Paragraph({text}))]}]})
  const url=URL.createObjectURL(await Packer.toBlob(file))
  const a=document.createElement('a')
  a.href=url; a.download=title.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.docx'
  a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}

/** Paste or edit CSV data in a dialog. Nothing changes until the rows pass validation. */
export function CsvDialog({open,title,columns,current,sample,template,onApply,onClose}:{open:boolean;title:string;columns:string;current:string;sample:string;template?:{name:string;csv:string};onApply:(csv:string)=>void;onClose:()=>void}) {
  const [csv,setCsv]=useState(current)
  const [error,setError]=useState('')
  const file=useRef<HTMLInputElement>(null)
  useEffect(()=>{if(open){setCsv(current);setError('')}},[open,current])
  const pick=(f?:File)=>{
    if(!f)return
    if(f.size>250_000){setError('Use a CSV under 250 KB.');return}
    const reader=new FileReader()
    reader.onload=()=>{setCsv(String(reader.result??''));setError('')}
    reader.onerror=()=>setError('That file couldn’t be read. Try another CSV file.')
    reader.readAsText(f)
  }
  return <Dialog.Root open={open} onOpenChange={o=>{if(!o)onClose()}}>
    <Dialog.Portal><Dialog.Backdrop className="ui-backdrop ui-backdrop-top" forceRender/><Dialog.Popup className="ui-dialog csv-dialog">
      <Dialog.Title className="ui-dialog-title">{title}</Dialog.Title>
      <Dialog.Description className="ui-dialog-text">Choose a CSV file or paste rows with these columns: {columns}. Applying replaces the rows you have now.{template&&<> <button type="button" className="csv-template" onClick={()=>downloadText(template.name,template.csv)}>Download a template</button> to fill in.</>}</Dialog.Description>
      <form onSubmit={e=>{e.preventDefault();try{onApply(csv);onClose()}catch(err){setError(err instanceof Error?err.message:'The CSV couldn’t be read.')}}} className="dialog-form">
        <Field label="CSV rows"><TextArea rows={8} spellCheck={false} className="mono" value={csv} onChange={e=>{setCsv(e.target.value);setError('')}}/></Field>
        <div className="csv-sources">
          <input ref={file} type="file" accept=".csv,text/csv" hidden aria-label="CSV file" onChange={e=>{pick(e.target.files?.[0]);e.target.value=''}}/>
          <Button variant="secondary" size="sm" onClick={()=>file.current?.click()}>Choose CSV file</Button>
          <Button variant="ghost" size="sm" onClick={()=>{setCsv(sample);setError('')}}>Use sample data</Button>
        </div>
        {error&&<Alert tone="danger">{error}</Alert>}
        <div className="ui-dialog-actions">
          <Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!csv.trim()}>Apply</Button>
        </div>
      </form>
    </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
}
