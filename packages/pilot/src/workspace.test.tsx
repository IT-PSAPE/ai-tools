// @vitest-environment jsdom
import {afterEach,expect,it} from 'vitest'
import {cleanup,fireEvent,render,screen,within,waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {App} from './app'
import {fixture,sheets,validated} from './workbooks/model'
import {eligible,loadMemory} from './memory/model'

afterEach(()=>{cleanup();localStorage.clear()})
type User=ReturnType<typeof userEvent.setup>
// The composer's Add menu carries memory in use and, for MOED, the chat's topic.
async function inAddMenu<T>(user:User,read:()=>T){
 await user.click(screen.getByRole('button',{name:'Add'}))
 await screen.findByRole('menu')
 const value=read()
 await user.keyboard('{Escape}')
 await waitFor(()=>expect(screen.queryByRole('menu')).toBeNull())
 return value
}
const memoryInUse=(user:User)=>inAddMenu(user,()=>screen.getByRole('menuitem',{name:/Memory and guidance/}).querySelector('.menu-meta')?.textContent??'')
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const topic=async(_user:User)=>screen.getByRole('button',{name:/^Topic: /}).textContent??''

it('has two standalone app shells with no cross-app switcher',()=>{
 const first=render(<App workspace="moev"/>)
 expect(screen.getByRole('heading',{name:'What shall we work on today?'})).toBeTruthy()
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
 expect(screen.getByText(/Exam coverage rule” is approved/)).toBeTruthy()
 // Archived items are read-only until they're restored as a draft.
 await user.click(screen.getByRole('button',{name:/Exam coverage rule/}))
 await user.click(screen.getByRole('button',{name:'Archive'}))
 await user.click(screen.getByRole('radio',{name:'Archived'}))
 await user.click(screen.getByRole('button',{name:/Exam coverage rule/}))
 expect((screen.getByLabelText('Title') as HTMLInputElement).readOnly).toBe(true)
 await user.click(screen.getByRole('button',{name:'Restore as draft'}))
 expect((screen.getByLabelText('Title') as HTMLInputElement).readOnly).toBe(false)
 await user.click(screen.getByRole('button',{name:'Approve for chat'}))
 expect(eligible(loadMemory('moed'),'exam')).toHaveLength(1)
 expect(eligible(loadMemory('moed'),'education')).toHaveLength(0)
 expect(loadMemory('moev')).toHaveLength(0)
 await user.click(screen.getByRole('button',{name:'Close settings'}))
 await user.click(screen.getByRole('button',{name:'New chat'}))
 expect(await memoryInUse(user)).toBe('1 in use')
 first.unmount()
 render(<App workspace="moed"/>)
 expect(await memoryInUse(user)).toBe('1 in use')
 await user.click(screen.getByRole('button',{name:'Topic: Exam'}))
 fireEvent.click(await screen.findByRole('menuitemradio',{name:/Education/}))
 await user.keyboard('{Escape}')
 await waitFor(()=>expect(screen.queryByRole('menu')).toBeNull())
 expect(await topic(user)).toBe('Education')
 expect(await memoryInUse(user)).toBe('')
})
it('derives linked formulas and validated analysis from the same inputs',()=>{
 const rows=fixture('moed')
 const result=validated('moed',rows)
 expect(result.kind==='exam'&&result.rows.map(r=>r.total.rate)).toEqual([70,80])
 expect(sheets('moed',rows)[1].rows[1][1]).toEqual({formula:'SUM(Entries!C2:C101)',result:40})
 rows[2][3]=11
 const edited=validated('moed',rows)
 expect(edited.kind==='exam'&&edited.rows[1].total.rate).toBe(85)
 expect(()=>validated('moed',[['2026-12-15','online',5,6,2,100]])).toThrow()
 // A formula typed in an entry cell points at its row and column.
 expect(()=>validated('moev',[['Youth',{formula:'1+1'},1]])).toThrow(expect.objectContaining({row:1,field:'entered',message:expect.stringMatching(/formula in Entered/)}))
})
it('scores a BB lesson offline, highlights the quotes and unlocks export only when every item is backed',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'BB feedback'}))
 expect(screen.getByRole('heading',{level:1,name:'BB feedback'})).toBeTruthy()
 await user.click(await screen.findByRole('button',{name:'Use a sample response'}))
 await user.click(screen.getByRole('button',{name:'Suggest scores'}))
 expect(await screen.findByText(/Suggestions are filled in/)).toBeTruthy()
 const excerpts=screen.getAllByLabelText(/excerpt$/) as HTMLInputElement[]
 expect(excerpts.length).toBeGreaterThan(0)
 for(const e of excerpts)expect(e.value).not.toBe('')
 expect(document.querySelectorAll('.lesson-text mark').length).toBe(excerpts.length)
 // Every item is clearly shown in the sample, so a teacher note is drafted and can be edited.
 const note=screen.getByRole('textbox',{name:'Feedback for the teacher'}) as HTMLTextAreaElement
 expect(note.value).toMatch(/^Thank you for this/)
 fireEvent.change(note,{target:{value:'Lovely work.'}})
 await user.click(screen.getByRole('button',{name:'Use suggested'}))
 expect((screen.getByRole('textbox',{name:'Feedback for the teacher'}) as HTMLTextAreaElement).value).toMatch(/^Thank you for this/)
 // The review survives leaving the page and coming back.
 await user.click(screen.getByRole('button',{name:'New chat'}))
 await user.click(screen.getByRole('button',{name:'BB feedback'}))
 const kept=await screen.findAllByLabelText(/excerpt$/) as HTMLInputElement[]
 expect(kept.map(e=>e.value)).toEqual(excerpts.map(e=>e.value))
 await user.click(screen.getByRole('button',{name:'New review'}))
 const confirm=await screen.findByRole('alertdialog',{name:'Start a new review?'})
 await user.click(within(confirm).getByRole('button',{name:'Clear review'}))
 expect(((await screen.findByRole('textbox',{name:'Lesson response'})) as HTMLTextAreaElement).value).toBe('')
})
it('shows MOED education from shared data and opens a chat about it',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Education'}))
 const table=await screen.findByRole('table')
 expect(within(table).getByText('Class 1')).toBeTruthy()
 expect(screen.getAllByText('Attendance').length).toBeGreaterThan(0)
 await user.click(screen.getByRole('button',{name:'Ask about this'}))
 const box=screen.getByRole('textbox',{name:'Message'}) as HTMLTextAreaElement
 expect(box.value).toMatch(/attendance/i)
 expect(await topic(user)).toBe('Education')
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
 const original=prompt.value
 expect(screen.getByRole('button',{name:'Aspect ratio: Portrait'})).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Create image'}))
 expect(screen.queryByRole('link',{name:'Download'})).toBeNull()
 await user.click(await screen.findByRole('button',{name:/Open image:/}))
 expect(screen.getByRole('link',{name:'Download'}).getAttribute('href')).toMatch(/^data:image\/svg\+xml/)
 await user.click(screen.getByRole('button',{name:'Use prompt'}))
 expect(prompt.value).toBe(original)
 expect(screen.getByRole('button',{name:'Aspect ratio: Portrait'})).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Aspect ratio: Portrait'}))
 await user.click(await screen.findByRole('menuitem',{name:/Square/}))
 expect(screen.getByRole('button',{name:'Aspect ratio: Square'})).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Create image'}))
 expect(screen.getByRole('status',{name:'Creating image'})).toBeTruthy()
 expect(screen.getAllByRole('button',{name:/Open image:/})).toHaveLength(1)
 await waitFor(()=>expect(screen.getAllByRole('button',{name:/Open image:/})).toHaveLength(2))
 // Setup details live in Settings, not on the page.
 expect(screen.queryByText(/image model/i)).toBeNull()
})
it('deletes an image only after confirming',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'Images'}))
 expect(screen.getByRole('heading',{level:1,name:'What would you like to make?'})).toBeTruthy()
 await user.click(await screen.findByRole('button',{name:/Group invitation/}))
 await user.click(screen.getByRole('button',{name:'Create image'}))
 await user.click(await screen.findByRole('button',{name:/Open image:/}))
 await user.click(screen.getByRole('button',{name:'Delete image'}))
 const confirm=await screen.findByRole('alertdialog',{name:'Delete this image?'})
 await user.click(within(confirm).getByRole('button',{name:'Cancel'}))
 await user.click(screen.getByRole('button',{name:'Delete image'}))
 await user.click(within(await screen.findByRole('alertdialog',{name:'Delete this image?'})).getByRole('button',{name:/^Delete/}))
 await waitFor(()=>expect(screen.queryAllByRole('button',{name:/Open image:/})).toHaveLength(0))
})

it('restores real browser chat history in the correct app',async()=>{
 const user=userEvent.setup()
 const first=render(<App workspace="moed"/>)
 fireEvent.change(screen.getByRole('textbox',{name:'Message'}),{target:{value:'Summarise a sample exam week'}})
 await user.click(screen.getByRole('button',{name:'Send message'}))
 await waitFor(()=>expect(localStorage.getItem('psape:chats:v1:moed')).toContain('Summarise a sample exam week'))
 first.unmount()
 const second=render(<App workspace="moed"/>)
 const history=screen.getByRole('navigation',{name:'Your chats'})
 await user.click(within(history).getByRole('button',{name:'Summarise a sample exam week'}))
 expect(within(screen.getByRole('list',{name:'Conversation'})).getByText('Summarise a sample exam week')).toBeTruthy()
 expect(screen.getByRole('button',{name:/^New chat$/}).getAttribute('aria-current')).toBeNull()
 second.unmount()
 render(<App workspace="moev"/>)
 expect(screen.queryByRole('button',{name:'Summarise a sample exam week'})).toBeNull()
})

it('opens the workbook with its analysis and asks about it in a new chat',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Exam workbook'}))
 expect(await screen.findByRole('heading',{level:1,name:'Exam workbook'})).toBeTruthy()
 const panel=await screen.findByRole('complementary',{name:'Analysis'})
 expect(within(panel).getByText('Participation')).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Ask about this'}))
 expect((screen.getByRole('textbox',{name:'Message'}) as HTMLTextAreaElement).value).toMatch(/participation/i)
 expect(await topic(user)).toBe('Exam')
})

it('imports education rows from a chosen CSV file and keeps them after a reload',async()=>{
 const user=userEvent.setup()
 const first=render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Education'}))
 await user.click(await screen.findByRole('button',{name:'Import'}))
 const dialog=await screen.findByRole('dialog',{name:'Import education data'})
 const csv='week,cohort,expected,attended,due,submitted\n2026-11-02,Class Zulu,20,18,20,15\n'
 fireEvent.change(within(dialog).getByLabelText('CSV file'),{target:{files:[new File([csv],'rows.csv',{type:'text/csv'})]}})
 await waitFor(()=>expect((within(dialog).getByRole('textbox',{name:'CSV rows'}) as HTMLTextAreaElement).value).toContain('Class Zulu'))
 await user.click(within(dialog).getByRole('button',{name:'Apply'}))
 expect(await screen.findByRole('rowheader',{name:'Class Zulu'})).toBeTruthy()
 first.unmount()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Education'}))
 expect(await screen.findByRole('rowheader',{name:'Class Zulu'})).toBeTruthy()
})
it('discards a memory draft only after confirming',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'Settings'}))
 await user.click(screen.getByRole('button',{name:'Memory'}))
 await user.click(await screen.findByRole('button',{name:'Add memory'}))
 fireEvent.change(await screen.findByLabelText('Title'),{target:{value:'Tone rule'}})
 fireEvent.change(screen.getByLabelText('What should the assistant reference?'),{target:{value:'Keep feedback short.'}})
 await user.click(screen.getByRole('button',{name:'Save draft'}))
 expect(loadMemory('moev')).toHaveLength(1)
 await user.click(screen.getByRole('button',{name:'Discard draft'}))
 const confirm=await screen.findByRole('alertdialog',{name:'Discard this draft?'})
 await user.click(within(confirm).getByRole('button',{name:'Discard'}))
 await waitFor(()=>expect(loadMemory('moev')).toHaveLength(0))
})

it('edits the workbook in table view and holds export back while an entry is wrong',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Exam workbook'}))
 await user.click(await screen.findByRole('radio',{name:'Table'}))
 const cells=screen.getAllByRole('textbox',{name:/, row 1$/}) as HTMLInputElement[]
 const numberCell=cells.find(c=>c.inputMode==='decimal')!
 const original=numberCell.value
 fireEvent.change(numberCell,{target:{value:'-5'}})
 // The problem names the row and column in plain words, and marks that cell.
 expect(await screen.findByText(/^Row 1: .+ needs a number/)).toBeTruthy()
 expect(numberCell.getAttribute('aria-invalid')).toBe('true')
 await user.click(screen.getByRole('button',{name:'Export'}))
 expect(await screen.findByText('Fix the entries to export')).toBeTruthy()
 expect(screen.getByRole('menuitem',{name:/Report/}).getAttribute('aria-disabled')).toBe('true')
 expect(screen.getByRole('menuitem',{name:/Workbook/}).getAttribute('aria-disabled')).toBe('true')
 await user.keyboard('{Escape}')
 fireEvent.change(numberCell,{target:{value:original}})
 await waitFor(()=>expect(screen.queryByText(/^Row 1:/)).toBeNull())
 // Week is a date field and Mode a choice, so nobody types codes.
 expect((screen.getByLabelText('Week, row 1') as HTMLInputElement).type).toBe('date')
 expect(screen.getByRole('combobox',{name:'Mode, row 1'})).toBeTruthy()
 // A new empty row waits quietly until it is filled in.
 const before=screen.getAllByRole('textbox',{name:/, row/}).length
 await user.click(screen.getByRole('button',{name:'Add row'}))
 expect(screen.getAllByRole('textbox',{name:/, row/}).length).toBeGreaterThan(before)
 expect(screen.getByText('Rows are counted once every column has a value.')).toBeTruthy()
 expect(screen.queryByText(/^Row \d+:/)).toBeNull()
 // A half-typed row waits quietly too, and a decimal can be typed one key at a time.
 const last=screen.getAllByRole('textbox',{name:/^Total score, row \d+$/}).at(-1) as HTMLInputElement
 fireEvent.change(last,{target:{value:'57.'}})
 expect(last.value).toBe('57.')
 expect(screen.queryByText(/^Row \d+:/)).toBeNull()
})

it('asks before closing Settings with unsaved memory edits',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'Settings'}))
 await user.click(screen.getByRole('button',{name:'Memory'}))
 await user.click(await screen.findByRole('button',{name:'Add memory'}))
 fireEvent.change(await screen.findByLabelText('Title'),{target:{value:'Half-written note'}})
 await user.click(screen.getByRole('button',{name:'Close settings'}))
 const confirm=await screen.findByRole('alertdialog',{name:'Discard your changes?'})
 await user.click(within(confirm).getByRole('button',{name:'Cancel'}))
 expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('Half-written note')
 await user.click(screen.getByRole('button',{name:'Close settings'}))
 await user.click(within(await screen.findByRole('alertdialog',{name:'Discard your changes?'})).getByRole('button',{name:'Discard changes'}))
 await waitFor(()=>expect(screen.queryByRole('heading',{name:'Settings'})).toBeNull())
})

it('edits education rows in place, explains a wrong row and keeps the last valid summary',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Education'}))
 await user.click(await screen.findByRole('radio',{name:'Rows'}))
 const attended=screen.getByRole('textbox',{name:'Attended, row 1'}) as HTMLInputElement
 fireEvent.change(attended,{target:{value:'999'}})
 expect(await screen.findByText(/^Row 1: Attended can’t be more than Expected/)).toBeTruthy()
 expect(attended.getAttribute('aria-invalid')).toBe('true')
 expect(screen.getByRole('button',{name:'Export report'}).hasAttribute('disabled')).toBe(true)
 // The summary keeps the last valid rows and offers the way back to the problem.
 await user.click(screen.getByRole('radio',{name:'Summary'}))
 await user.click(screen.getByRole('button',{name:'Fix the rows'}))
 fireEvent.change(screen.getByRole('textbox',{name:'Attended, row 1'}),{target:{value:'1'}})
 await waitFor(()=>expect(screen.queryByText(/^Row 1:/)).toBeNull())
 await user.click(screen.getByRole('radio',{name:'Summary'}))
 expect(screen.getByRole('button',{name:'Export report'}).hasAttribute('disabled')).toBe(false)
})

it('keeps half-typed education rows while another page is open',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Education'}))
 await user.click(await screen.findByRole('radio',{name:'Rows'}))
 await user.click(screen.getByRole('button',{name:'Add row'}))
 const rows=screen.getAllByRole('textbox',{name:/^Class, row \d+$/})
 fireEvent.change(rows.at(-1)!,{target:{value:'Class New'}})
 expect(screen.queryByText(/^Row \d+:/)).toBeNull()
 await user.click(screen.getByRole('button',{name:'Exam workbook'}))
 await user.click(screen.getByRole('button',{name:'Education'}))
 expect((await screen.findAllByRole('textbox',{name:/^Class, row \d+$/})).map(i=>(i as HTMLInputElement).value)).toContain('Class New')
})

it('drops the table draft once the rows move to the sheet, so older rows never return',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Exam workbook'}))
 await user.click(await screen.findByRole('radio',{name:'Table'}))
 await user.click(screen.getByRole('button',{name:'Add row'}))
 await waitFor(()=>expect(JSON.parse(localStorage.getItem('psape:workbook-draft:v1:moed')??'null')?.view).toBe('table'))
 await user.click(screen.getByRole('radio',{name:'Sheet'}))
 await waitFor(()=>expect(localStorage.getItem('psape:workbook-draft:v1:moed')).toBe('null'))
 expect(screen.queryByText(/^Row \d+:/)).toBeNull()
})

it('goes back to the memory list when Memory is chosen again, asking first about unsaved edits',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'Settings'}))
 await user.click(screen.getByRole('button',{name:'Memory'}))
 await user.click(await screen.findByRole('button',{name:'Add memory'}))
 fireEvent.change(await screen.findByLabelText('Title'),{target:{value:'Half-written note'}})
 await user.click(screen.getByRole('button',{name:'Memory'}))
 await user.click(within(await screen.findByRole('alertdialog',{name:'Discard your changes?'})).getByRole('button',{name:'Discard changes'}))
 expect(await screen.findByRole('button',{name:'Add memory'})).toBeTruthy()
 expect(screen.queryByLabelText('Title')).toBeNull()
})

it('lets the lesson response be edited and put back without losing the scores',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moev"/>)
 await user.click(screen.getByRole('button',{name:'BB feedback'}))
 await user.click(await screen.findByRole('button',{name:'Use a sample response'}))
 await user.click(screen.getByRole('button',{name:'Suggest scores'}))
 await waitFor(()=>expect(document.querySelectorAll('.lesson-text mark').length).toBeGreaterThan(0))
 await user.click(screen.getByRole('button',{name:'Edit response'}))
 await user.click(screen.getByRole('button',{name:'Done editing'}))
 expect(document.querySelectorAll('.lesson-text mark').length).toBeGreaterThan(0)
 expect(screen.queryByRole('alertdialog')).toBeNull()
})

it('keeps a table edit and the table view after leaving the workbook',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Exam workbook'}))
 await user.click(await screen.findByRole('radio',{name:'Table'}))
 const cell=(screen.getAllByRole('textbox',{name:/, row 1$/}) as HTMLInputElement[]).find(c=>c.inputMode==='decimal')!
 const name=cell.getAttribute('aria-label')!
 const next=String(Number(cell.value)+1)
 fireEvent.change(cell,{target:{value:next}})
 await user.click(screen.getByRole('button',{name:'Education'}))
 await user.click(screen.getByRole('button',{name:'Exam workbook'}))
 expect((await screen.findByRole('radio',{name:'Table'})).getAttribute('aria-checked')).toBe('true')
 expect((screen.getByRole('textbox',{name}) as HTMLInputElement).value).toBe(next)
})

it('puts a removed table row back with Undo',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 await user.click(screen.getByRole('button',{name:'Exam workbook'}))
 await user.click(await screen.findByRole('radio',{name:'Table'}))
 const count=screen.getAllByRole('button',{name:/^Remove row/}).length
 await user.click(screen.getByRole('button',{name:'Remove row 1'}))
 expect(screen.getAllByRole('button',{name:/^Remove row/})).toHaveLength(count-1)
 expect(await screen.findByText('Row 1 removed.')).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Undo'}))
 expect(screen.getAllByRole('button',{name:/^Remove row/})).toHaveLength(count)
})
