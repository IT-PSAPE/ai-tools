import {describe,expect,it} from 'vitest'
import {examRows,examSummary,progressRows,progressSummary,ratio} from './index'
describe('ministry reporting',()=>{
  const exam=(week:string,mode:string,eligible:string,participated:string,graded:string,scoreTotal:string)=>({week,mode,eligible,participated,graded,scoreTotal})
  it('weights exam scores by graded count and participation by eligible count',()=>{
    const [w]=examSummary(examRows([exam('2026-12-08','online','15','5','1','70'),exam('2026-12-08','in-person','10','10','9','900')]))
    expect(w.total.rate).toBe(60)
    expect(w.total.average).toBe(97)
    expect(w.partial).toBe(false)
  })
  it('does not manufacture figures for a missing mode or zero denominator',()=>{
    const [w]=examSummary(examRows([exam('2026-12-08','online','0','0','0','0')]))
    expect(w.partial).toBe(true)
    expect(w.total.rate).toBeNull()
    expect(w.total.average).toBeNull()
  })
  it('rejects impossible counts, duplicate modes, invalid dates and blank cells',()=>{
    expect(()=>examRows([exam('2026-12-08','online','10','11','0','0')])).toThrow()
    const r=exam('2026-12-08','online','10','2','1','50')
    expect(()=>examRows([r,r])).toThrow(/duplicate/)
    expect(()=>examRows([{...r,week:'2026-02-30'}])).toThrow()
    expect(()=>examRows([{...r,graded:''}])).toThrow()
  })
  it('computes whole-import progression and rejects duplicate labels',()=>{
    const inputs=[{group:'A',entered:'10',progressed:'8'},{group:'B',entered:'20',progressed:'4'}]
    expect(progressSummary(progressRows(inputs)).at(-1)?.rate).toBe(40)
    expect(()=>progressRows([inputs[0],{...inputs[0],group:'a'}])).toThrow()
    expect(ratio(0,0)).toBeNull()
  })
})
