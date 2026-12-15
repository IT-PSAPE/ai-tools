// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {App} from './main'
afterEach(cleanup)

it('opens each workspace, builds a report, and rejects invalid imports',async()=>{
 const user=userEvent.setup()
 render(<App/>)
 expect(screen.getByRole('heading',{name:'MoEV workspace'})).toBeTruthy()
 expect(screen.getByText('All imported groups')).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'MOED'}))
 expect(screen.getByText('Participation change:')).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Draft weekly report'}))
 expect((await screen.findByRole<HTMLTextAreaElement>('textbox',{name:'Review report'})).value).toContain('+10.0 pp')
 fireEvent.change(screen.getByLabelText('MOED aggregate exam CSV'),{target:{value:'week,mode,eligible,participated,graded,scoreTotal\n2026-12-08,online,2,4,0,0'}})
 await user.click(screen.getByRole('button',{name:'Apply CSV'}))
 expect(screen.getByRole('status').textContent).toContain('graded ≤ participated ≤ eligible')
})
it('keeps education chat separate from exam chat and MoEV',async()=>{
 const user=userEvent.setup()
 render(<App/>)
 await user.click(screen.getByRole('button',{name:'MOED'}))
 await user.click(screen.getByRole('button',{name:'Chat'}))
 await user.selectOptions(screen.getByLabelText('Chat area'),'education')
 await user.type(screen.getByLabelText('Test prompt'),'Education preview input')
 await user.click(screen.getByRole('button',{name:'Preview reply'}))
 expect(await screen.findByText('Education preview input')).toBeTruthy()
 await user.selectOptions(screen.getByLabelText('Chat area'),'exam')
 expect(screen.queryByText('Education preview input')).toBeNull()
 await user.click(screen.getByRole('button',{name:'MoEV'}))
 await user.click(screen.getByRole('button',{name:'Chat'}))
 expect(screen.queryByText('Education preview input')).toBeNull()
 await user.click(screen.getByRole('button',{name:'MOED'}))
 await user.click(screen.getByRole('button',{name:'Chat'}))
 await user.selectOptions(screen.getByLabelText('Chat area'),'education')
 expect(screen.getByText('Education preview input')).toBeTruthy()
})
it('does not produce a lesson score until every item has a corroborating excerpt',async()=>{
 const user=userEvent.setup()
 render(<App/>)
 await user.click(screen.getByRole('button',{name:'BB feedback'}))
 fireEvent.change(screen.getByLabelText('Synthetic lesson response'),{target:{value:'Objective stated. Learner explained. Follow-up agreed.'}})
 await user.click(screen.getByRole('button',{name:'Open review checklist'}))
 expect(screen.queryByRole('button',{name:'Download Word draft'})).toBeNull()
 for(const [label,excerpt] of [['Lesson objective','Objective stated'],['Evidence of understanding','Learner explained'],['Next step','Follow-up agreed']]){
   fireEvent.change(screen.getByLabelText(label+' excerpt'),{target:{value:excerpt}})
   await user.selectOptions(screen.getByLabelText(label+' score'),'2')
 }
 expect(screen.getByRole('status').textContent).toContain('6 / 6')
 expect(screen.getByRole('button',{name:'Download Word draft'})).toBeTruthy()
})
