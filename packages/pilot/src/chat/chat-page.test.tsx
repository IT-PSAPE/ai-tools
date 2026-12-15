// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen} from '@testing-library/react'
import {afterEach,expect,it,vi} from 'vitest'
import {useState} from 'react'
import type {DraftProvider} from '@psape/ai'
import {ChatPage} from './chat-page'
import type {Turn} from './conversations'

afterEach(()=>{cleanup();vi.useRealTimers()})
it('shows a queued prompt immediately and retries only that turn after a timeout',async()=>{
 vi.useFakeTimers()
 const draft=vi.fn<DraftProvider['draft']>()
   .mockImplementationOnce(()=>new Promise(()=>{}))
   .mockResolvedValueOnce({text:'Reviewed preview.',provider:'local-preview',requiresReview:true})
 function Demo(){
   const [turns,setTurns]=useState<Turn[]>([])
   return <ChatPage thread={{id:'t',workspace:'moev',area:'lesson',turns}} guidance="" memoryTitles={[]} onMemory={()=>{}} onImages={()=>{}} setArea={()=>{}}
     onTurn={t=>setTurns(prev=>[...prev,t])} onFinish={(id,update)=>setTurns(prev=>prev.map(t=>t.id===id?{...t,...update}:t))} provider={{draft}}/>
 }
 render(<Demo/>)
 fireEvent.change(screen.getByRole('textbox',{name:'Message'}),{target:{value:'Review this example'}})
 fireEvent.click(screen.getByRole('button',{name:'Send message'}))
 expect(screen.getByText('Review this example')).toBeTruthy()
 expect(screen.getByRole('status').textContent).toContain('Preparing')
 await act(async()=>{await vi.advanceTimersByTimeAsync(8000)})
 expect(screen.getByRole('status').textContent).toContain('didn’t finish')
 await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Retry'}))})
 expect(screen.getByText('Reviewed preview.')).toBeTruthy()
 expect(screen.getAllByText('Review this example')).toHaveLength(1)
 expect(draft).toHaveBeenCalledTimes(2)
})
it('stops a reply, says so and keeps the prompt for another try',async()=>{
 const draft=vi.fn<DraftProvider['draft']>().mockImplementation(()=>new Promise(()=>{}))
 function Demo(){
   const [turns,setTurns]=useState<Turn[]>([])
   return <ChatPage thread={{id:'stop-t',workspace:'moev',area:'lesson',turns}} guidance="" memoryTitles={[]} onMemory={()=>{}} onImages={()=>{}} setArea={()=>{}}
     onTurn={t=>setTurns(prev=>[...prev,t])} onFinish={(id,update)=>setTurns(prev=>prev.map(t=>t.id===id?{...t,...update}:t))} provider={{draft}}/>
 }
 render(<Demo/>)
 fireEvent.change(screen.getByRole('textbox',{name:'Message'}),{target:{value:'Plan a session'}})
 fireEvent.click(screen.getByRole('button',{name:'Send message'}))
 await act(async()=>{fireEvent.click(screen.getByRole('button',{name:'Stop reply'}))})
 expect(screen.getByText(/You stopped this reply/)).toBeTruthy()
 expect(screen.getByRole('button',{name:'Send message'})).toBeTruthy()
 expect(screen.getByText('Plan a session')).toBeTruthy()
})
