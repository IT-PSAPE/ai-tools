import {useState} from 'react'
import Papa from 'papaparse'
import {Alert,Button,Dialog,Field,TextArea} from '@psape/ui'

export const pct=(n:number|null)=>n===null?'—':(Math.round(n*10)/10).toFixed(1)+'%'
export const dateLabel=(iso:string)=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
export function parseCsv<T>(csv:string,validate:(r:Record<string,string>[])=>T):T {
  if(csv.length>250_000) throw Error('Use a CSV under 250 KB.')
  const result=Papa.parse<Record<string,string>>(csv,{header:true,skipEmptyLines:'greedy',transformHeader:h=>h.trim()})
  if(result.errors.length || !result.data.length) throw Error('The CSV needs a header row and at least one data row.')
  return validate(result.data)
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
export function CsvDialog({open,title,columns,current,sample,onApply,onClose}:{open:boolean;title:string;columns:string;current:string;sample:string;onApply:(csv:string)=>void;onClose:()=>void}) {
  const [csv,setCsv]=useState(current)
  const [error,setError]=useState('')
  return <Dialog.Root open={open} onOpenChange={o=>{if(o){setCsv(current);setError('')}else onClose()}}>
    <Dialog.Portal><Dialog.Backdrop className="ui-backdrop"/><Dialog.Popup className="ui-dialog csv-dialog">
      <Dialog.Title className="ui-dialog-title">{title}</Dialog.Title>
      <Dialog.Description className="ui-dialog-text">Paste rows with these columns: {columns}.</Dialog.Description>
      <form onSubmit={e=>{e.preventDefault();try{onApply(csv);onClose()}catch(err){setError(err instanceof Error?err.message:'The CSV couldn’t be read.')}}} style={{marginTop:16}}>
        <Field label="CSV rows"><TextArea rows={8} spellCheck={false} className="mono" value={csv} onChange={e=>{setCsv(e.target.value);setError('')}}/></Field>
        {error&&<Alert tone="danger">{error}</Alert>}
        <div className="ui-dialog-actions" style={{marginTop:4}}>
          <Button variant="ghost" onClick={()=>{setCsv(sample);setError('')}} style={{marginRight:'auto'}}>Use sample data</Button>
          <Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!csv.trim()}>Apply</Button>
        </div>
      </form>
    </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
}
