// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest'
import {cleanup,fireEvent,render,screen} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {App} from './app'
import {fixture,sheets,validated} from './workbooks/model'
import {eligible,loadMemory} from './memory/model'

afterEach(()=>{cleanup();localStorage.clear()})
it('has two standalone app shells with no cross-app switcher',()=>{
 const first=render(<App workspace="moev"/>)
 expect(screen.getByRole('heading',{name:'What can I help with?'})).toBeTruthy()
 expect(screen.getByRole('button',{name:'Progression workbook'})).toBeTruthy()
 expect(screen.queryByRole('button',{name:/Switch workspace/})).toBeNull()
 first.unmount()
 render(<App workspace="moed"/>)
 expect(screen.getByRole('button',{name:'Exam workbook'})).toBeTruthy()
 expect(screen.queryByRole('button',{name:'Progression workbook'})).toBeNull()
})
it('separates memory by app and area and only uses approved entries',async()=>{
 const user=userEvent.setup()
 const first=render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Settings'}))
 await user.click(screen.getByRole('button',{name:'Memory'}))
 await user.click(await screen.findByRole('button',{name:'Add memory'}))
 fireEvent.change(await screen.findByLabelText('Title'),{target:{value:'Exam coverage rule'}})
 fireEvent.change(screen.getByLabelText('What should the assistant reference?'),{target:{value:'Flag any missing participation mode.'}})
 await user.click(screen.getByRole('button',{name:'Save draft'}))
 expect(eligible(loadMemory('moed'),'exam')).toHaveLength(0)
 await user.click(screen.getByRole('button',{name:'Approve for chat'}))
 expect(eligible(loadMemory('moed'),'exam')).toHaveLength(1)
 expect(eligible(loadMemory('moed'),'education')).toHaveLength(0)
 expect(loadMemory('moev')).toHaveLength(0)
 await user.click(screen.getByRole('button',{name:'New chat'}))
 expect(screen.getByText('Approved context: Exam coverage rule')).toBeTruthy()
 first.unmount()
 render(<App workspace="moed"/>)
 expect(screen.getByText('Approved context: Exam coverage rule')).toBeTruthy()
 await user.selectOptions(screen.getByLabelText('Chat area'),'education')
 expect(screen.queryByText('Approved context: Exam coverage rule')).toBeNull()
})
it('derives linked formulas and validated analysis from the same inputs',()=>{
 const rows=fixture('moed')
 const result=validated('moed',rows)
 expect(result.kind==='exam'&&result.rows.map(r=>r.total.rate)).toEqual([70,80])
 expect(sheets('moed',rows)[1].rows[1][1]).toEqual({formula:'SUM(Entries!C2:C5)',result:40})
 rows[2][3]=11
 const edited=validated('moed',rows)
 expect(edited.kind==='exam'&&edited.rows[1].total.rate).toBe(85)
 expect(()=>validated('moed',[['2026-12-15','online',5,6,2,100]])).toThrow()
})
it('keeps the BB checklist in MoEV',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'BB feedback'}))
 fireEvent.change(await screen.findByLabelText('Synthetic lesson response'),{target:{value:'Objective stated.'}})
 await user.click(screen.getByRole('button',{name:'Open review checklist'}))
 expect(screen.getByRole('status').textContent).toContain('excerpt')
})
it('keeps the profile and settings separate, with memory inside Settings',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev" profile={{name:'Preview Operator'}}/>)
 expect(screen.getByText('Preview Operator')).toBeTruthy()
 expect(screen.queryByRole('button',{name:'Memory'})).toBeNull()
 await user.click(screen.getByRole('button',{name:'Settings'}))
 expect(screen.getByRole('heading',{name:'Settings'})).toBeTruthy()
 expect(screen.getByRole('button',{name:'Memory'})).toBeTruthy()
})
it('creates an image, opens its actions and reuses both prompt and ratio',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'Images'}))
 await user.click(await screen.findByRole('button',{name:/Group invitation/}))
 const prompt=screen.getByRole('textbox',{name:'Describe your image'}) as HTMLTextAreaElement
 const ratio=screen.getByRole('combobox',{name:'Aspect ratio'}) as HTMLSelectElement
 const original=prompt.value
 expect(ratio.value).toBe('portrait')
 await user.click(screen.getByRole('button',{name:'Create preview'}))
 expect(screen.queryByRole('link',{name:'Download SVG'})).toBeNull()
 await user.click(await screen.findByRole('button',{name:/View preview:/}))
 expect(screen.getByRole('link',{name:'Download SVG'}).getAttribute('href')).toMatch(/^data:image\/svg\+xml/)
 await user.click(screen.getByRole('button',{name:'Use prompt'}))
 expect(prompt.value).toBe(original)
 expect(ratio.value).toBe('portrait')
 await user.click(screen.getByRole('button',{name:'Create preview'}))
 expect(screen.getAllByRole('button',{name:/View preview:/})).toHaveLength(2)
 expect(screen.getByText(/No image model connected/)).toBeTruthy()
})
