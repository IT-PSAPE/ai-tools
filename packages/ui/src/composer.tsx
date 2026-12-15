import {forwardRef,useCallback,useLayoutEffect,useRef,type ComponentPropsWithoutRef,type ComponentPropsWithRef,type ReactNode} from 'react'
import {ArrowUp} from 'lucide-react'

/**
 * The one composer, used by chat and by Images. Both get the same frame, the same text area,
 * the same toolbar and the same send button; only the tools on the left differ.
 */
function Root({className,...props}:ComponentPropsWithoutRef<'form'>) {
  return <form {...props} className={'ui-composer'+(className?' '+className:'')}/>
}
/** Grows with its content up to a limit, then scrolls. Enter sends; Shift+Enter adds a line. On touch keyboards Enter adds a line and the button sends. */
const touch=()=>typeof matchMedia==='function'&&matchMedia('(hover: none) and (pointer: coarse)').matches
const Input=forwardRef<HTMLTextAreaElement,ComponentPropsWithRef<'textarea'>>(function Input({onKeyDown,value,...props},outer){
  const inner=useRef<HTMLTextAreaElement|null>(null)
  const set=useCallback((el:HTMLTextAreaElement|null)=>{
    inner.current=el
    if(typeof outer==='function')outer(el);else if(outer)outer.current=el
  },[outer])
  useLayoutEffect(()=>{
    const el=inner.current
    if(!el||!el.style)return
    el.style.height='auto'
    if(el.scrollHeight)el.style.height=Math.min(el.scrollHeight,200)+'px'
  },[value])
  return <textarea ref={set} rows={1} value={value} {...props} onKeyDown={e=>{
    onKeyDown?.(e)
    if(e.defaultPrevented)return
    if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&!touch()){e.preventDefault();e.currentTarget.form?.requestSubmit()}
  }}/>
})
function Bar({tools,children}:{tools?:ReactNode;children?:ReactNode}) {
  return <div className="ui-composer-bar"><div className="ui-composer-tools">{tools}</div>{children}</div>
}
function Send({label='Send message',...props}:Omit<ComponentPropsWithoutRef<'button'>,'type'>&{label?:string}) {
  return <button {...props} type="submit" aria-label={label} title={label} className="ui-send"><ArrowUp aria-hidden size={18} strokeWidth={2.2}/></button>
}
export const Composer={Root,Input,Bar,Send}
