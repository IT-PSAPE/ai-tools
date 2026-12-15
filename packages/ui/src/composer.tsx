import type { ComponentPropsWithRef, ComponentPropsWithoutRef } from 'react'
import { Button } from '@base-ui/react/button'
import { ArrowUp } from 'lucide-react'

function Root(props:ComponentPropsWithoutRef<'form'>) {
  return <form {...props} className="composer rounded-[28px] border border-neutral-300 bg-white px-4 pb-2 pt-3 shadow-[0_3px_12px_#00000008]"/>
}
function Input(props:ComponentPropsWithRef<'textarea'>) {
  return <textarea {...props} rows={2} className="block w-full resize-none bg-transparent px-1 text-[16px] outline-none placeholder:text-neutral-500 focus-visible:outline-none"/>
}
function Toolbar(props:ComponentPropsWithoutRef<'div'>) {
  return <div {...props} className="mt-2 flex min-h-9 items-center justify-between gap-2"/>
}
function Send(props:ComponentPropsWithoutRef<typeof Button>) {
  return <Button {...props} type="submit" aria-label="Send message" className="grid size-9 shrink-0 place-items-center rounded-full bg-neutral-900 text-white disabled:bg-neutral-200 disabled:text-neutral-500"><ArrowUp aria-hidden size={19}/></Button>
}
export const Composer={Root,Input,Toolbar,Send}
