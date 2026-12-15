import {useState,type Dispatch,type ReactNode,type SetStateAction} from 'react'
import {Bar,Button,Check,CircleAlert,ClipboardCheck,ConfirmDialog,Download,Input,MessageSquare,PencilLine,RotateCcw,Segmented,TextArea} from '@psape/ui'
import {pilotRubric,rubricScore,type RubricLevel} from '@psape/domain'
import {scoreLesson,suggestLessonOffline,teacherNote,type GuidanceItem,type ModelProvider} from '@psape/ai'
import {exportWord,PageAlert} from './workflow-utils'

type Row={id:string;level?:RubricLevel;evidence:string;reason?:string}
/** Held by the app so a review survives moving between pages. */
export type LessonReview={lesson:string;editing:boolean;rows:Row[];note?:string}
const emptyReview=():LessonReview=>({lesson:'',editing:true,rows:pilotRubric.map(c=>({id:c.id,evidence:''}))})
const levels:{value:'0'|'1'|'2';label:string}[]=[{value:'0',label:'Not shown'},{value:'1',label:'Partly'},{value:'2',label:'Clearly'}]
const levelName=['Not shown','Partly shown','Clearly shown']
const sample='The objective today is to explain the parable of the sower and what it means for our own lives. Thandi explained in her own words that the seed on the path is the word that never takes root, and she gave an example from her week. We discussed the questions in pairs and everyone shared one thing they found difficult. Next week we will meet on Tuesday, and each person will practise sharing the story with one friend before then.'
const normal=(s:string)=>s.toLowerCase().replace(/[“”"']/g,'').replace(/\s+/g,' ').trim()
const found=(lesson:string,quote:string)=>!!quote.trim()&&normal(lesson).includes(normal(quote))

/** Find a quote in the text the same way the checks do: ignoring case, quote marks and spacing. */
function locate(text:string,quote:string):[number,number]|null{
 const map:number[]=[];let norm=''
 for(let i=0;i<text.length;i++){
  const ch=text[i]
  if(/[“”"']/.test(ch))continue
  if(/\s/.test(ch)){if(norm&&!norm.endsWith(' ')){norm+=' ';map.push(i)}continue}
  norm+=ch.toLowerCase();map.push(i)
 }
 const q=normal(quote);if(!q)return null
 const at=norm.indexOf(q);if(at<0)return null
 return [map[at],map[at+q.length-1]+1]
}
/** Show the response with each criterion's quote highlighted in that criterion's colour. */
function Highlighted({text,rows}:{text:string;rows:Row[]}){
 const spans=rows.flatMap((r,i)=>{const at=locate(text,r.evidence);return at?[{start:at[0],end:at[1],i}]:[]})
  .sort((a,b)=>a.start-b.start).filter((s,i,all)=>i===0||s.start>=all[i-1].end)
 const out:ReactNode[]=[];let at=0
 spans.forEach((s,k)=>{if(s.start>at)out.push(text.slice(at,s.start));out.push(<mark key={k} data-c={s.i} data-n={s.i+1}>{text.slice(s.start,s.end)}</mark>);at=s.end})
 out.push(text.slice(at))
 return <p className="lesson-text">{out}</p>
}

export function LessonFeedback({model,guidance=[],header,review:held,onReview,onAsk}:{model?:ModelProvider;guidance?:GuidanceItem[];header:(actions:ReactNode)=>ReactNode;
 review:LessonReview|null;onReview:Dispatch<SetStateAction<LessonReview|null>>;onAsk:(prompt:string)=>void}) {
 const review=held??emptyReview()
 const {lesson,editing,rows}=review
 const change=(fn:(r:LessonReview)=>LessonReview)=>onReview(r=>fn(r??emptyReview()))
 const setLesson=(value:string)=>{setNotice('');change(r=>({...r,lesson:value,rows:r.rows.map(x=>x.reason?{...x,reason:undefined}:x)}))}
 const setEditing=(value:boolean)=>change(r=>({...r,editing:value}))
 const setRows=(next:Row[]|((rows:Row[])=>Row[]))=>change(r=>({...r,rows:typeof next==='function'?next(r.rows):next}))
 const [scoring,setScoring]=useState(false)
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 const [asking,setAsking]=useState<null|'reset'|'replace'>(null)
 // A suggested reason no longer applies once the person changes the level or the quote.
 const patch=(id:string,p:Partial<Row>)=>{setNotice('');setRows(list=>list.map(r=>r.id===id?{...r,...p,reason:undefined}:r))}
 const ready=rows.every(r=>r.level!==undefined&&(r.level===0||found(lesson,r.evidence)))
 const score=ready?rubricScore(pilotRubric,Object.fromEntries(rows.map(r=>[r.id,r.level]))):null
 const suggestedNote=score===null?'':teacherNote(rows.map(r=>({id:r.id,level:r.level,evidence:r.evidence})))
 const note=review.note??suggestedNote
 const setNote=(value:string|undefined)=>change(r=>({...r,note:value}))
 const done=rows.filter(r=>r.level!==undefined).length
 const needQuote=rows.filter(r=>r.level!==undefined&&r.level!==0&&!found(lesson,r.evidence)).length
 const hasWork=!!lesson.trim()||done>0
 const reset=()=>{onReview(null);setNotice('');setError('')}
 const suggest=async()=>{
  setScoring(true);setError('');setNotice('')
  try{
   const result=model?.live?await scoreLesson({provider:model,lesson,rubric:pilotRubric,guidance}):suggestLessonOffline(lesson,pilotRubric)
   change(prev=>({...prev,editing:false,note:undefined,rows:pilotRubric.map(c=>{const r=result.criteria.find(x=>x.id===c.id);return {id:c.id,level:r?.evidenceFound?r.level:r?.level===0?0:undefined,evidence:r?.evidence??'',reason:r?.reason}})}))
   setNotice('Suggestions are filled in. Check each level and quote before you export.')
  }catch{setError('Scores couldn’t be suggested just now. You can still score each item yourself.')}
  finally{setScoring(false)}
 }
 // Chat builds on the levels the reviewer confirmed instead of scoring from scratch.
 const askAbout=()=>{
  const confirmed=pilotRubric.flatMap((c,i)=>{const r=rows[i];return r.level===undefined?[]:['- '+c.label+': '+levelName[r.level]+(r.evidence?' (“'+r.evidence+'”)':'')]})
  const cut=lesson.length>1700
  onAsk('Using the BB checklist, give the teacher short, kind feedback on this lesson response and one next step.'+(confirmed.length?'\nThe reviewer has confirmed:\n'+confirmed.join('\n'):'')+(cut?'\n(The response is shortened to its first 1,700 characters.)':'')+'\n\n'+lesson.slice(0,1700))
 }
 const exportReview=()=>{
  const body=['DRAFT · Requires lead review','Review score: '+(score??'—')+' / 100','',
   ...(note.trim()?['Feedback for the teacher',note.trim(),'']:[]),
   ...pilotRubric.flatMap((c,i)=>{const r=rows[i];return [c.label+' ('+c.weight+'%)','Level: '+(r.level===undefined?'Not scored':levelName[r.level]),'Quote: '+(r.evidence||'None'),'']}),
   'Lesson response',lesson].join('\n')
  void exportWord('BB lesson feedback',body).catch(()=>setError('The feedback couldn’t be downloaded. Try again.'))
 }
 return <section className="work" aria-label="BB feedback">
  {header(<>
   <Button variant="ghost" aria-label="Ask about this" disabled={!lesson.trim()} onClick={askAbout}><MessageSquare size={15} aria-hidden/><span className="hide-sm">Ask about this</span></Button>
   {hasWork&&<Button variant="ghost" aria-label="New review" onClick={()=>setAsking('reset')}><RotateCcw size={15} aria-hidden/><span className="hide-sm">New review</span></Button>}
   <Button variant="secondary" aria-label="Export report" disabled={score===null} title={score===null?'Score every item, each backed by a quote, to export.':undefined} onClick={exportReview}><Download size={15} aria-hidden/><span className="hide-sm">Export report</span></Button>
  </>)}
  {error&&<PageAlert onDismiss={()=>setError('')}>{error}</PageAlert>}
  <div className="work-body review">
   <article className="review-doc" aria-labelledby="lesson-title">
    <div className="doc-toolbar">
     <h2 id="lesson-title">Lesson response</h2>
     {!editing&&<Button variant="ghost" size="sm" onClick={()=>setEditing(true)}><PencilLine size={14} aria-hidden/>Edit response</Button>}
     {editing&&!lesson&&<Button variant="ghost" size="sm" onClick={()=>setLesson(sample)}>Use a sample response</Button>}
     {editing&&!!lesson.trim()&&<Button variant="secondary" size="sm" onClick={()=>setEditing(false)}><Check size={14} aria-hidden/>Done editing</Button>}
    </div>
    {editing?<TextArea aria-label="Lesson response" className="lesson-input" value={lesson} placeholder="Paste a de-identified lesson response. Then suggest scores, or score each checklist item yourself." onChange={e=>setLesson(e.target.value)}/>
     :<Highlighted text={lesson} rows={rows}/>}
   </article>
   <aside className="review-panel" aria-label="Review">
    <div className="panel-score">
     <div className="score-figure"><span className="score-value">{score??'–'}</span><span className="score-of">out of 100</span></div>
     <Bar value={score} label="Review score"/>
     <p className="score-note" role="status">{notice||(score!==null?'Every item is scored and backed by a quote. Ready to export.':needQuote?needQuote+(needQuote===1?' quote needs':' quotes need')+' fixing before you can export.':done+' of '+rows.length+' items scored')}</p>
     <Button variant={done>0?'secondary':'primary'} onClick={()=>{if(done>0)setAsking('replace');else void suggest()}} disabled={!lesson.trim()||scoring}><ClipboardCheck size={15} aria-hidden/>{scoring?'Suggesting…':'Suggest scores'}</Button>
    </div>
    <ol className="criteria" aria-label="Checklist">
     {pilotRubric.map((c,i)=>{const r=rows[i];const quoteOk=found(lesson,r.evidence);const problem=r.level!==undefined&&r.level!==0&&!quoteOk
      return <li key={c.id} className="criterion" data-c={i} data-done={r.level!==undefined&&!problem||undefined}>
      <div className="criterion-head"><span className="criterion-num" aria-hidden>{i+1}</span>
       <div className="criterion-text"><h3>{c.label} <span className="criterion-weight">{c.weight}%</span></h3><p className="criterion-guide">{c.guidance}</p></div></div>
      <Segmented label={c.label+' level'} value={r.level===undefined?undefined:String(r.level) as '0'|'1'|'2'} options={levels} onChange={v=>patch(c.id,{level:Number(v) as RubricLevel})}/>
      {r.level!==0&&<div className="criterion-quote">
       <Input aria-label={c.label+' excerpt'} aria-describedby={problem?'quote-'+c.id:undefined} aria-invalid={problem||undefined} value={r.evidence} placeholder="Quote the words that show this" onChange={e=>patch(c.id,{evidence:e.target.value})}/>
       {problem&&<span id={'quote-'+c.id} className="quote-check"><CircleAlert size={13} aria-hidden/>{r.evidence.trim()?'These words aren’t in the response.':'Add a quote to back this level.'}</span>}
      </div>}
      {r.reason&&<p className="criterion-reason">{r.reason}</p>}
     </li>})}
    </ol>
    {score!==null&&<section className="teacher-note" aria-labelledby="note-title">
     <div className="teacher-note-head"><h3 id="note-title">Feedback for the teacher</h3>
      {review.note!==undefined&&review.note!==suggestedNote&&<Button variant="ghost" size="sm" onClick={()=>setNote(undefined)}><RotateCcw size={14} aria-hidden/>Use suggested</Button>}</div>
     <TextArea aria-label="Feedback for the teacher" rows={5} value={note} onChange={e=>setNote(e.target.value)}/>
     <p className="teacher-note-hint">Written from the levels above. Edit it before you export; it goes at the top of the report.</p>
    </section>}
   </aside>
  </div>
  <ConfirmDialog open={asking==='reset'} danger title="Start a new review?" confirm="Clear review"
   text="This clears the lesson response, levels and quotes. Export the report first if you need it." onConfirm={reset} onClose={()=>setAsking(null)}/>
  <ConfirmDialog open={asking==='replace'} title="Replace your scores?" confirm="Replace scores"
   text="Suggested levels and quotes will replace the ones already entered." onConfirm={()=>void suggest()} onClose={()=>setAsking(null)}/>
 </section>
}
