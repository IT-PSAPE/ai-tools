// @vitest-environment jsdom
import {afterEach,expect,it,vi} from 'vitest'
import {cleanup,fireEvent,render,screen,within,waitFor} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type {ModelProvider} from '@psape/ai'
import {App} from './app'
import {applyThreadAction,sidebarGroups,type Thread} from './chat/conversations'
import {loadMemory} from './memory/model'

afterEach(()=>{cleanup();localStorage.clear();vi.restoreAllMocks()})

const thread=(id:string,extra:Partial<Thread>={}):Thread=>({id,workspace:'moed',area:'exam',turns:[{id:id+'-t',prompt:'Question '+id,response:'Answer'}],...extra})

it('groups chats into pinned, projects, recent and archived',()=>{
 let threads=[thread('a'),thread('b'),thread('c'),{...thread('d'),turns:[]}]
 threads=applyThreadAction(threads,'a',{type:'pin'})
 threads=applyThreadAction(threads,'b',{type:'move',projectId:'p1'})
 threads=applyThreadAction(threads,'c',{type:'rename',title:'  Weekly exam check  '})
 let g=sidebarGroups(threads,[{id:'p1',name:'Term 1'}])
 expect(g.pinned.map(t=>t.id)).toEqual(['a'])
 expect(g.projects[0].threads.map(t=>t.id)).toEqual(['b'])
 expect(g.recent.map(t=>t.title)).toEqual(['Weekly exam check'])
 threads=applyThreadAction(threads,'a',{type:'archive'})
 g=sidebarGroups(threads,[])
 expect(g.pinned).toHaveLength(0)
 expect(g.archived.map(t=>t.id)).toEqual(['a'])
 expect(g.recent.map(t=>t.id)).toEqual(['b','c'])
 expect(applyThreadAction(threads,'b',{type:'delete'}).map(t=>t.id)).toEqual(['a','c','d'])
})

it('answers offline with a tool step and turns a correction into a draft memory',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 fireEvent.change(screen.getByRole('textbox',{name:'Message'}),{target:{value:'Compare participation for the latest two weeks'}})
 await user.click(screen.getByRole('button',{name:'Send message'}))
 expect(await screen.findByText(/^(Checked|Drafted|Read) /)).toBeTruthy()
 await user.click(screen.getByRole('button',{name:'Correct it'}))
 fireEvent.change(screen.getByLabelText('What should the answer have said?'),{target:{value:'Mention the online mode first.'}})
 await user.click(screen.getByRole('button',{name:'Save correction'}))
 const saved=loadMemory('moed')
 expect(saved).toHaveLength(1)
 expect(saved[0]).toMatchObject({state:'draft',kind:'Example',scope:'exam'})
 expect(saved[0].body).toContain('Mention the online mode first.')
})

it('pins and deletes a chat from the sidebar menu',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 fireEvent.change(screen.getByRole('textbox',{name:'Message'}),{target:{value:'Exam rate this week'}})
 await user.click(screen.getByRole('button',{name:'Send message'}))
 await screen.findByText(/^(Checked|Drafted|Read) /)
 const sidebar=screen.getByRole('complementary',{name:'Sidebar'})
 await user.click(within(sidebar).getByRole('button',{name:'More options for Exam rate this week'}))
 await user.click(await screen.findByRole('menuitem',{name:'Pin'}))
 await waitFor(()=>expect(within(sidebar).getByRole('navigation',{name:'Pinned chats'})).toBeTruthy())
 await user.click(within(sidebar).getByRole('button',{name:'More options for Exam rate this week'}))
 await user.click(await screen.findByRole('menuitem',{name:'Delete'}))
 const confirm=await screen.findByRole('alertdialog',{name:'Delete chat?'})
 await user.click(within(confirm).getByRole('button',{name:'Delete'}))
 await waitFor(()=>expect(within(sidebar).queryByText('Exam rate this week')).toBeNull())
 // Deleting the open chat leaves a fresh, empty chat rather than an older one.
 expect(screen.getByRole('heading',{name:'What can I help you prepare today?'})).toBeTruthy()
 expect((screen.getByRole('textbox',{name:'Message'}) as HTMLTextAreaElement).value).toBe('')
})
it('renames and deletes a project, moving its chats back to Chats',async()=>{
 const user=userEvent.setup()
 render(<App workspace="moed"/>)
 fireEvent.change(screen.getByRole('textbox',{name:'Message'}),{target:{value:'Exam rate this week'}})
 await user.click(screen.getByRole('button',{name:'Send message'}))
 await screen.findByText(/^(Checked|Drafted|Read) /)
 const sidebar=screen.getByRole('complementary',{name:'Sidebar'})
 await user.click(within(sidebar).getByRole('button',{name:'New project'}))
 fireEvent.change(await screen.findByLabelText('Project name'),{target:{value:'Term 4'}})
 await user.click(screen.getByRole('button',{name:'Create project'}))
 await user.click(within(sidebar).getByRole('button',{name:'More options for Exam rate this week'}))
 await user.click(await screen.findByRole('menuitem',{name:'Move to project'}))
 fireEvent.click(await screen.findByRole('menuitem',{name:'Term 4'}))
 await waitFor(()=>expect(within(sidebar).queryByText('Move a chat here from its menu.')).toBeNull())
 await user.click(await within(sidebar).findByRole('button',{name:'More options for project Term 4'}))
 await user.click(await screen.findByRole('menuitem',{name:'Rename project'}))
 const name=await screen.findByLabelText('Project name') as HTMLInputElement
 fireEvent.change(name,{target:{value:'Term 4 exams'}})
 await user.click(screen.getByRole('button',{name:'Rename'}))
 await user.click(await within(sidebar).findByRole('button',{name:'More options for project Term 4 exams'}))
 await user.click(await screen.findByRole('menuitem',{name:'Delete project'}))
 const confirm=await screen.findByRole('alertdialog',{name:'Delete project?'})
 await user.click(within(confirm).getByRole('button',{name:'Delete project'}))
 await waitFor(()=>expect(within(sidebar).queryByText('Term 4 exams')).toBeNull())
 expect(within(within(sidebar).getByRole('navigation',{name:'Your chats'})).getByText('Exam rate this week')).toBeTruthy()
})

it('suggests lesson scores only from quotes found in the response, and needs a live model',async()=>{
 const user=userEvent.setup()
 const lesson='The objective is to explain the parable. Students discuss the questions in pairs. Ends with a prayer.'
 const reply=JSON.stringify({criteria:[
  {id:'objective',level:2,evidence:'The objective is to explain the parable',reason:'Clear aim'},
  {id:'understanding',level:2,evidence:'Students discuss the questions in pairs',reason:'Active'},
  {id:'next-step',level:2,evidence:'apply it at work this week',reason:'Invented quote'}]})
 const model:ModelProvider={label:'Test model',live:true,complete:async()=>({text:reply,toolCalls:[],finish:'stop'})}
 render(<App workspace="moev" model={model}/>)
 await user.click(screen.getByRole('button',{name:'BB feedback'}))
 fireEvent.change(await screen.findByRole('textbox',{name:'Lesson response'}),{target:{value:lesson}})
 await user.click(screen.getByRole('button',{name:'Suggest scores'}))
 expect(await screen.findByText(/Suggestions are filled in/)).toBeTruthy()
 const excerpts=screen.getAllByLabelText(/excerpt$/) as HTMLInputElement[]
 // The invented quote is dropped, so that item falls back to “Not shown” and nothing unbacked is highlighted.
 expect(excerpts.map(e=>e.value)).toEqual(['The objective is to explain the parable','Students discuss the questions in pairs'])
 expect(document.querySelectorAll('.lesson-text mark')).toHaveLength(2)
})
