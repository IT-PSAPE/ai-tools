import { useState } from 'react'
import Papa from 'papaparse'
import { Button, Field, Notice } from '@psape/ui'

export const pct=(n:number|null)=>n===null?'Not available':n.toFixed(1)+'%'
export const delta=(a:number|null,b:number|null)=>a===null||b===null?'Not comparable':(a-b>0?'+':'')+(a-b).toFixed(1)+' pp'
export function parseCsv<T>(csv:string,validate:(r:Record<string,string>[])=>T):T {
  if(csv.length>250_000) throw Error('Use a CSV under 250 KB.')
  const result=Papa.parse<Record<string,string>>(csv,{header:true,skipEmptyLines:'greedy',transformHeader:h=>h.trim()})
  if(result.errors.length || !result.data.length) throw Error('The CSV needs a header and correctly formatted data rows.')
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

export function CsvInput({name,sample,onImport}:{name:string;sample:string;onImport:(csv:string)=>void}) {
  const [csv,setCsv]=useState(sample)
  const [status,setStatus]=useState('')
  return <form className="stack" onSubmit={e=>{e.preventDefault();try {onImport(csv);setStatus('CSV validated and applied.')} catch(error){setStatus(error instanceof Error?error.message:'Could not read the CSV.')}}}>
    <Field label={name}><textarea rows={4} spellCheck={false} value={csv} onChange={e=>{setCsv(e.target.value);setStatus('')}}/></Field>
    <div className="actions"><Button type="submit">Apply CSV</Button><Button type="button" className="secondary" onClick={()=>{setCsv(sample);onImport(sample);setStatus('Synthetic sample restored.')}}>Restore sample</Button></div>
    {status&&<Notice>{status}</Notice>}
  </form>
}
