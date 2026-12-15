import {describe,expect,it} from 'vitest'
import {demoEducation,demoExam,demoFunnel,demoReasons,educationRows,educationSummary,examComparison,examRows,funnelRows,funnelSummary,pilotRubric,reasonRows,reasonSummary,rubricScore} from './index'

const csv=(text:string)=>{const [head,...lines]=text.split('\n');const keys=head.split(',');return lines.map(l=>Object.fromEntries(l.split(',').map((v,i)=>[keys[i],v])))}

describe('exam comparison',()=>{
  it('compares the latest two complete weeks and writes observations from the figures',()=>{
    const c=examComparison(examRows(csv(demoExam)))
    expect(c.complete).toBe(true)
    expect(c.participationChange).toBe(10)
    expect(c.averageChange).toBe(4.4)
    expect(c.modes.find(m=>m.mode==='online')?.rate).toBe(75)
    expect(c.observations[0]).toBe('Participation rose from 70.0% to 80.0% (+10.0 pts).')
  })
  it('refuses to compare when a week is missing a mode',()=>{
    const rows=examRows(csv(demoExam)).filter(r=>!(r.week==='2026-12-08'&&r.mode==='online'))
    const c=examComparison(rows)
    expect(c.complete).toBe(false)
    expect(c.participationChange).toBeNull()
    expect(c.observations.join(' ')).toMatch(/missing a participation mode/)
  })
})
describe('MoEV analysis',()=>{
  it('ranks reasons fruit did not progress',()=>{
    const s=reasonSummary(reasonRows(csv(demoReasons)))
    expect(s.total).toBe(10)
    expect(s.byReason[0]).toEqual({label:'Lost contact',count:5,share:50})
    expect(s.groups.find(g=>g.group==='Group A')?.top).toBe('Work schedule clash')
    expect(()=>reasonRows([{group:'A',stage:'',reason:'x',count:'1'}])).toThrow()
  })
  it('computes step and overall conversion',()=>{
    const s=funnelSummary(funnelRows(csv(demoFunnel)))
    expect(s.total.counts).toEqual([21,11,6])
    expect(s.groups[0].steps[0].rate).toBe(66.7)
    expect(s.total.overall).toBe(28.6)
    expect(()=>funnelRows([{group:'A',Contacted:'2','Started BB':'3','Reached centre':'1'}])).toThrow()
  })
  it('scores the rubric out of 100 only when complete',()=>{
    expect(rubricScore(pilotRubric,{objective:2,understanding:1,'next-step':0})).toBe(50)
    expect(rubricScore(pilotRubric,{objective:2})).toBeNull()
  })
})
describe('MOED education',()=>{
  it('tracks attendance and submission week on week',()=>{
    const s=educationSummary(educationRows(csv(demoEducation)))
    expect(s.weeks.map(w=>w.attendance)).toEqual([73.7,81.6])
    expect(s.submissionChange).toBe(10.5)
    expect(()=>educationRows([{week:'2026-12-01',cohort:'A',expected:'1',attended:'2',due:'0',submitted:'0'}])).toThrow()
  })
})
