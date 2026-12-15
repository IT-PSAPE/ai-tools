// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {App} from './main'
afterEach(cleanup)
async function chooseWorkspace(user:ReturnType<typeof userEvent.setup>,name:'MOED'|'MoEV'){
 await user.click(screen.getByRole('button',{name:/Switch workspace/}))
 await user.click(await screen.findByRole('menuitem',{name:new RegExp(name,'i')}))
}

it('opens each workspace, builds a report, and rejects invalid imports',async()=>{
 const user=userEvent.setup()
 render(<App/>)
 expect(screen.getByRole('heading',{name:'What can I help with?'})).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Progression'}))
 expect(await screen.findByText('All imported groups')).toBeTruthy()
 await chooseWorkspace(user,'MOED')
 await user.click(screen.getByRole('button',{name:'Exams'}))
 expect(await screen.findByText('Participation change:')).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Draft weekly report'}))
 expect((await screen.findByRole<HTMLTextAreaElement>('textbox',{name:'Review report'})).value).toContain('+10.0 pp')
 fireEvent.change(screen.getByLabelText('MOED aggregate exam CSV'),{target:{value:'week,mode,eligible,participated,graded,scoreTotal\n2026-12-08,online,2,4,0,0'}})
 await user.click(screen.getByRole('button',{name:'Apply CSV'}))
 expect(screen.getByRole('status').textContent).toContain('graded ≤ participated ≤ eligible')
})
it('keeps education chat separate from exam chat and MoEV',async()=>{
 const user=userEvent.setup()
 render(<App/>)
 await chooseWorkspace(user,'MOED')
 await user.selectOptions(screen.getByLabelText('Chat area'),'education')
 await user.type(screen.getByLabelText('Message'),'Education preview input')
 await user.click(screen.getByRole('button',{name:'Send message'}))
 expect(await screen.findByLabelText('Conversation')).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'New chat'}))
 await user.selectOptions(screen.getByLabelText('Chat area'),'exam')
 expect(screen.queryByLabelText('Conversation')).toBeNull()
 await chooseWorkspace(user,'MoEV')
 expect(screen.queryByLabelText('Conversation')).toBeNull()
 await chooseWorkspace(user,'MOED')
 await user.click(screen.getByRole('button',{name:'Education preview input'}))
 expect(screen.getByLabelText('Conversation').textContent).toContain('Education preview input')
})
it('does not produce a lesson score until every item has a corroborating excerpt',async()=>{
 const user=userEvent.setup()
 render(<App/>)
 await user.click(screen.getByRole('button',{name:'BB feedback'}))
 fireEvent.change(await screen.findByLabelText('Synthetic lesson response'),{target:{value:'Objective stated. Learner explained. Follow-up agreed.'}})
 await user.click(screen.getByRole('button',{name:'Open review checklist'}))
 expect(screen.queryByRole('button',{name:'Download Word draft'})).toBeNull()
 for(const [label,excerpt] of [['Lesson objective','Objective stated'],['Evidence of understanding','Learner explained'],['Next step','Follow-up agreed']]){
   fireEvent.change(screen.getByLabelText(label+' excerpt'),{target:{value:excerpt}})
   await user.selectOptions(screen.getByLabelText(label+' score'),'2')
 }
 expect(screen.getByRole('status').textContent).toContain('6 / 6')
 expect(screen.getByRole('button',{name:'Download Word draft'})).toBeTruthy()
})
