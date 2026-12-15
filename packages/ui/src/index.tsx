import {cloneElement,useEffect,useId,useRef,useState,type ComponentPropsWithoutRef,type ComponentPropsWithRef,type ReactElement,type ReactNode} from 'react'
import {Dialog} from '@base-ui/react/dialog'
import {Menu} from '@base-ui/react/menu'
import {Popover} from '@base-ui/react/popover'
import {ArrowDown,ArrowUp,CircleAlert as AlertIcon,CircleCheck,Minus,TriangleAlert} from 'lucide-react'
import './theme.css'

export {Dialog,Menu,Popover}
export {Composer} from './composer'
export {
  ArrowLeft,ArrowUp,BookOpen,ChartNoAxesCombined,Check,ChevronDown,ChevronRight,CircleAlert,ClipboardCheck,Copy,Download,Ellipsis,FileText,
  FolderPlus,GraduationCap,Image as ImageIcon,Leaf,MessageSquare,PanelLeftClose,PanelLeftOpen,PanelRight,PencilLine,Pin,PinOff,Plus,RectangleHorizontal,
  RectangleVertical,RotateCcw,Settings2,Sparkles,Square,SquarePen,ThumbsUp,Trash2,Upload,UserRound,Wand2,Wrench,X,Archive,ArchiveRestore,Folder,FolderOpen,Brain,Undo2,Redo2,CalendarDays,CircleCheck,
} from 'lucide-react'

type Variant='primary'|'secondary'|'ghost'|'danger'
/** The one button. Variants change emphasis only; size and shape stay the same everywhere. */
export function Button({variant='primary',size,className,type='button',...props}:ComponentPropsWithRef<'button'>&{variant?:Variant;size?:'sm'}){
  return <button type={type} {...props} data-variant={variant} data-size={size} className={'ui-btn'+(className?' '+className:'')}/>
}
/** Icon-only button. The label is required so every icon has an accessible name and a tooltip. */
export function IconButton({label,size,className,type='button',...props}:Omit<ComponentPropsWithRef<'button'>,'aria-label'>&{label:string;size?:'sm'}){
  return <button type={type} aria-label={label} title={label} {...props} data-size={size} className={'ui-icon-btn'+(className?' '+className:'')}/>
}
export function Field({label,hint,children,className}:{label:string;hint?:string;children:ReactElement<{id?:string;'aria-describedby'?:string}>;className?:string}){
  const id=useId(),hintId=id+'-hint'
  return <div className={'ui-field'+(className?' '+className:'')}><label className="ui-field-label" htmlFor={id}>{label}</label>
    {cloneElement(children,{id,'aria-describedby':hint?hintId:undefined})}{hint&&<span id={hintId} className="ui-field-hint">{hint}</span>}</div>
}
export function Input(props:ComponentPropsWithRef<'input'>){return <input {...props} className={'ui-input'+(props.className?' '+props.className:'')}/>}
export function TextArea(props:ComponentPropsWithRef<'textarea'>){return <textarea {...props} className={'ui-input'+(props.className?' '+props.className:'')}/>}
export function Select(props:ComponentPropsWithRef<'select'>){return <select {...props} className={'ui-input'+(props.className?' '+props.className:'')}/>}
export function Badge({tone,children}:{tone?:'accent'|'highlight'|'warn';children:ReactNode}){return <span className="ui-badge" data-tone={tone}>{children}</span>}
export function Alert({tone,children,polite}:{tone?:'danger'|'ok';children:ReactNode;polite?:boolean}){const Icon=tone==='danger'?AlertIcon:tone==='ok'?CircleCheck:TriangleAlert;return <p role={tone==='ok'||polite?'status':'alert'} className="ui-alert" data-tone={tone}><Icon size={16} aria-hidden/><span>{children}</span></p>}
export function EmptyState({title,children,action,icon}:{title:string;children?:ReactNode;action?:ReactNode;icon?:ReactNode}){return <div className="ui-empty">{icon&&<span className="ui-empty-icon" aria-hidden>{icon}</span>}<strong>{title}</strong>{children&&<p>{children}</p>}{action}</div>}

/** Single-choice control with radio semantics. */
export function Segmented<T extends string>({label,value,options,onChange}:{label:string;value:T|undefined;options:{value:T;label:string}[];onChange:(value:T)=>void}){
  const refs=useRef<(HTMLButtonElement|null)[]>([])
  const current=Math.max(0,options.findIndex(o=>o.value===value))
  return <div role="radiogroup" aria-label={label} className="ui-segmented" onKeyDown={e=>{
    const step=e.key==='ArrowRight'||e.key==='ArrowDown'?1:e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:0
    if(!step)return
    e.preventDefault()
    const next=(current+step+options.length)%options.length
    onChange(options[next].value);refs.current[next]?.focus()
  }}>
    {options.map((o,i)=><button key={o.value} ref={el=>{refs.current[i]=el}} type="button" role="radio" aria-checked={o.value===value} tabIndex={i===current?0:-1} onClick={()=>onChange(o.value)}>{o.label}</button>)}
  </div>
}

/** A labelled figure. `delta` is a change in percentage points; its sign sets the tone. */
export function Stat({label,value,note,delta}:{label:string;value:string;note?:ReactNode;delta?:number|null}){
  const dir=delta==null?undefined:delta>0?'up':delta<0?'down':'flat'
  return <div className="ui-stat">
    <span className="ui-stat-label">{label}</span>
    <span className="ui-stat-value">{value}</span>
    {(dir||note)&&<span className="ui-stat-note">{dir&&<Delta value={delta!}/>}{dir&&note?' ':null}{note}</span>}
  </div>
}
export function Delta({value}:{value:number}){
  const dir=value>0?'up':value<0?'down':'flat',Icon=dir==='up'?ArrowUp:dir==='down'?ArrowDown:Minus
  return <span className="ui-delta" data-dir={dir}><Icon size={11} aria-hidden/>{Math.abs(value).toFixed(1)} pts<span className="sr-only">{dir==='up'?' up':dir==='down'?' down':' unchanged'}</span></span>
}
export function Bar({value,label}:{value:number|null;label:string}){
  return <div className="ui-bar" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value??0}><span style={{width:Math.max(0,Math.min(100,value??0))+'%'}}/></div>
}

export function MenuItem({danger,className,...props}:ComponentPropsWithoutRef<typeof Menu.Item>&{danger?:boolean}){
  return <Menu.Item {...props} data-danger={danger||undefined} className={'ui-menu-item'+(className?' '+className:'')}/>
}
/** Menu popup with the shared look. */
export function MenuPopup({children,side='bottom',align='start'}:{children:ReactNode;side?:'top'|'bottom'|'left'|'right';align?:'start'|'center'|'end'}){
  return <Menu.Portal><Menu.Positioner sideOffset={6} side={side} align={align} className="ui-positioner"><Menu.Popup className="ui-menu">{children}</Menu.Popup></Menu.Positioner></Menu.Portal>
}

/** Replaces window.confirm: an in-app confirmation that names the consequence. */
export function ConfirmDialog({open,title,text,confirm,danger,onConfirm,onClose}:{open:boolean;title:string;text:string;confirm:string;danger?:boolean;onConfirm:()=>void;onClose:()=>void}){
  return <Dialog.Root open={open} onOpenChange={o=>{if(!o)onClose()}}>
    <Dialog.Portal><Dialog.Backdrop className="ui-backdrop ui-backdrop-top" forceRender/><Dialog.Popup className="ui-dialog" role="alertdialog">
      <Dialog.Title className="ui-dialog-title">{title}</Dialog.Title>
      <Dialog.Description className="ui-dialog-text">{text}</Dialog.Description>
      <div className="ui-dialog-actions"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={danger?'danger':'primary'} onClick={()=>{onConfirm();onClose()}}>{confirm}</Button></div>
    </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
}
/** Replaces window.prompt: asks for one short value. */
export function PromptDialog({open,title,label,confirm,initial='',maxLength=60,onSubmit,onClose}:{open:boolean;title:string;label:string;confirm:string;initial?:string;maxLength?:number;onSubmit:(value:string)=>void;onClose:()=>void}){
  const [value,setValue]=useState(initial)
  const id=useId()
  useEffect(()=>{if(open)setValue(initial)},[open,initial])
  return <Dialog.Root open={open} onOpenChange={o=>{if(!o)onClose()}}>
    <Dialog.Portal><Dialog.Backdrop className="ui-backdrop ui-backdrop-top" forceRender/><Dialog.Popup className="ui-dialog">
      <Dialog.Title className="ui-dialog-title">{title}</Dialog.Title>
      <form onSubmit={e=>{e.preventDefault();if(!value.trim())return;onSubmit(value.trim());onClose()}} style={{marginTop:16}}>
        <label className="ui-field" htmlFor={id}><span className="ui-field-label">{label}</span><Input id={id} autoFocus value={value} maxLength={maxLength} onChange={e=>setValue(e.target.value)}/></label>
        <div className="ui-dialog-actions" style={{marginTop:8}}><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!value.trim()}>{confirm}</Button></div>
      </form>
    </Dialog.Popup></Dialog.Portal>
  </Dialog.Root>
}
