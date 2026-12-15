import {useMemo,useState,type Dispatch,type ReactNode,type SetStateAction} from 'react'
import {Bar,Button,Check,CircleAlert,ConfirmDialog,Download,Input,MessageSquare,PencilLine,RotateCcw,Segmented,Sparkles,TextArea} from '@psape/ui'
import {pilotRubric,rubricScore,type RubricLevel} from '@psape/domain'
import {scoreLesson,suggestLessonOffline,type GuidanceItem,type ModelProvider} from '@psape/ai'
import {exportWord,PageAlert} from './workflow-utils'

type Row={id:string;level?:RubricLevel;evidence:string;reason?:string}
/** Held by the app so a review survives moving between pages. */
export type LessonReview={lesson:string;editing:boolean;rows:Row[]}
const emptyReview=():LessonReview=>({lesson:'',editing:true,rows:pilotRubric.map(c=>({id:c.id,evidence:''}))})
const levels:{value:'0'|'1'|'2';label:string}[]=[{value:'0',label:'Not shown'},{value:'1',label:'Partly'},{value:'2',label:'Clearly'}]
const levelName=['Not shown','Partly shown','Clearly shown']
const sample='The objective today is to explain the parable of the sower and what it means for our own lives. Thandi explained in her own words that the seed on the path is the word that never takes root, and she gave an example from her week. We discussed the questions in pairs and everyone shared one thing they found difficult. Next week we will meet on Tuesday, and each person will practise sharing the story with one friend before then.'
const normal=(s:string)=>s.toLowerCase().replace(/[“”"']/g,'').replace(/\s+/g,' ').trim()
const found=(lesson:string,quote:string)=>!!quote.trim()&&normal(lesson).includes(normal(quote))

/** Show the response with each criterion's quote highlighted in that criterion's colour. */
function Highlighted({text,rows}:{text:string;rows:Row[]}){
 const spans=rows.flatMap((r,i)=>{const q=r.evidence.trim();if(!q)return [];const at=text.toLowerCase().indexOf(q.toLowerCase());return at<0?[]:[{start:at,end:at+q.length,i}]})
  .sort((a,b)=>a.start-b.start).filter((s,i,all)=>i===0||s.start>=all[i-1].end)
 const out:ReactNode[]=[];let at=0
 spans.forEach((s,k)=>{if(s.start>at)out.push(text.slice(at,s.start));out.push(<mark key={k} data-c={s.i}>{text.slice(s.start,s.end)}</mark>);at=s.end})
 out.push(text.slice(at))
 return <p className="lesson-text">{out}</p>
}

export function LessonFeedback({model,guidance=[],header,review:held,onReview,onAsk}:{model?:ModelProvider;guidance?:GuidanceItem[];header:(actions:ReactNode)=>ReactNode;
 review:LessonReview|null;onReview:Dispatch<SetStateAction<LessonReview|null>>;onAsk:(prompt:string)=>void}) {
 const review=held??emptyReview()
 const {lesson,editing,rows}=review
 const change=(fn:(r:LessonReview)=>LessonReview)=>onReview(r=>fn(r??emptyReview()))
 const setLesson=(value:string)=>change(r=>({...r,lesson:value}))
 const setEditing=(value:boolean)=>change(r=>({...r,editing:value}))
 const setRows=(next:Row[]|((rows:Row[])=>Row[]))=>change(r=>({...r,rows:typeof next==='function'?next(r.rows):next}))
 const [scoring,setScoring]=useState(false)
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 const [asking,setAsking]=useState<null|'reset'|'replace'>(null)
 const patch=(id:string,p:Partial<Row>)=>setRows(list=>list.map(r=>r.id===id?{...r,...p}:r))
 const ready=rows.every(r=>r.level!==undefined&&(r.level===0||found(lesson,r.evidence)))
 const score=ready?rubricScore(pilotRubric,Object.fromEntries(rows.map(r=>[r.id,r.level]))):null
 const done=rows.filter(r=>r.level!==undefined).length
 const needQuote=rows.filter(r=>r.level!==undefined&&r.level!==0&&!found(lesson,r.evidence)).length
 const hasWork=!!lesson.trim()||done>0
 const words=useMemo(()=>lesson.trim()?lesson.trim().split(/\s+/).length:0,[lesson])
 const reset=()=>{onReview(null);setNotice('');setError('')}
 const suggest=async()=>{
  setScoring(true);setError('');setNotice('')
  try{
   const result=model?.live?await scoreLesson({provider:model,lesson,rubric:pilotRubric,guidance}):suggestLessonOffline(lesson,pilotRubric)
   change(prev=>({...prev,editing:false,rows:pilotRubric.map(c=>{const r=result.criteria.find(x=>x.id===c.id);return {id:c.id,level:r?.evidenceFound?r.level:r?.level===0?0:undefined,evidence:r?.evidence??'',reason:r?.reason}})}))
   setNotice('Suggestions are filled in. Check each level and quote before you export.')
  }catch{setError('Scores couldn’t be suggested just now. You can still score each item yourself.')}
  finally{setScoring(false)}
 }
 const exportReview=()=>{
  const body=['DRAFT · Requires lead review','Review score: '+(score??'—')+' / 100','',
   ...pilotRubric.flatMap((c,i)=>{const r=rows[i];return [c.label+' ('+c.weight+'%)','Level: '+(r.level===undefined?'Not scored':levelName[r.level]),'Quote: '+(r.evidence||'None'),'']}),
   'Lesson response',lesson].join('\n')
  void exportWord('BB lesson feedback',body).catch(()=>setError('The feedback couldn’t be downloaded. Try again.'))
 }
 return <section className="work" aria-label="BB feedback">
  {header(<>
   {hasWork&&<Button variant="ghost" aria-label="New review" onClick={()=>setAsking('reset')}><RotateCcw size={15} aria-hidden/><span className="hide-sm">New review</span></Button>}
   <Button variant="ghost" aria-label="Ask about this" disabled={!lesson.trim()} onClick={()=>onAsk('Using the BB checklist, give the teacher short, kind feedback on this lesson response and one next step:\n\n'+lesson.slice(0,1700))}><MessageSquare size={15} aria-hidden/><span className="hide-sm">Ask about this</span></Button>
   <Button variant="secondary" aria-label="Export report" disabled={score===null} onClick={exportReview}><Download size={15} aria-hidden/><span className="hide-sm">Export report</span></Button>
  </>)}
  {error&&<PageAlert onDismiss={()=>setError('')}>{error}</PageAlert>}
  <div className="work-body review">
   <div className="ui-card review-source">
    <div className="card-head">
     <h2>Lesson response</h2>
     <span className="card-meta">{words} {words===1?'word':'words'}</span>
     {!editing&&<Button variant="ghost" size="sm" onClick={()=>setEditing(true)}><PencilLine size={14} aria-hidden/>Edit</Button>}
    </div>
    {editing?<TextArea aria-label="Lesson response" className="lesson-input" value={lesson} placeholder="Paste a de-identified lesson response to review." onChange={e=>setLesson(e.target.value)}/>
     :<Highlighted text={lesson} rows={rows}/>}
    {editing&&!lesson&&<div className="card-foot"><Button variant="ghost" size="sm" onClick={()=>setLesson(sample)}>Use a sample response</Button></div>}
   </div>
   <div className="review-side">
    <div className="ui-card score-card">
     <div className="score-figure"><span className="score-value">{score??'—'}</span><span className="score-of">/ 100</span></div>
     <Bar value={score} label="Review score"/>
     <p className="score-note">{score!==null?'Every item is scored and backed by a quote.':done===rows.length&&needQuote?needQuote+(needQuote===1?' quote needs':' quotes need')+' fixing before you can export':done+' of '+rows.length+' items scored'}</p>
     <Button onClick={()=>{if(done>0)setAsking('replace');else void suggest()}} disabled={!lesson.trim()||scoring}><Sparkles size={15} aria-hidden/>{scoring?'Suggesting…':'Suggest scores'}</Button>
    </div>
    {notice&&<p role="status" className="review-notice"><Check size={15} aria-hidden/>{notice}</p>}
    <ol className="criteria" aria-label="Checklist">
     {pilotRubric.map((c,i)=>{const r=rows[i];const quoteOk=found(lesson,r.evidence);return <li key={c.id} className="ui-card criterion" data-c={i}>
      <div className="criterion-head"><span className="criterion-dot" aria-hidden/><h3>{c.label}</h3><span className="ui-badge">{c.weight}%</span></div>
      <p className="criterion-guide">{c.guidance}</p>
      <Segmented label={c.label+' level'} value={r.level===undefined?undefined:String(r.level) as '0'|'1'|'2'} options={levels} onChange={v=>patch(c.id,{level:Number(v) as RubricLevel})}/>
      {r.level!==0&&<label className="ui-field">
       <span className="ui-field-label">Quote from the response</span>
       <Input aria-label={c.label+' excerpt'} aria-describedby={r.evidence.trim()||r.level!==undefined?'quote-'+c.id:undefined} value={r.evidence} placeholder="Copy the words that show this" onChange={e=>patch(c.id,{evidence:e.target.value})}/>
       {r.evidence.trim()?<span id={'quote-'+c.id} className="quote-check" data-ok={quoteOk}>{quoteOk?<Check size={13} aria-hidden/>:<CircleAlert size={13} aria-hidden/>}{quoteOk?'Found in the response':'These words aren’t in the response'}</span>
        :r.level!==undefined&&<span id={'quote-'+c.id} className="quote-check" data-ok="false"><CircleAlert size={13} aria-hidden/>Add a quote to back this level</span>}
      </label>}
      {r.reason&&<p className="criterion-reason">{r.reason}</p>}
     </li>})}
    </ol>
   </div>
  </div>
  <ConfirmDialog open={asking==='reset'} danger title="Start a new review?" confirm="Clear review"
   text="This clears the lesson response, levels and quotes. Export the report first if you need it." onConfirm={reset} onClose={()=>setAsking(null)}/>
  <ConfirmDialog open={asking==='replace'} title="Replace your scores?" confirm="Replace scores"
   text="Suggested levels and quotes will replace the ones already entered." onConfirm={()=>void suggest()} onClose={()=>setAsking(null)}/>
 </section>
}
