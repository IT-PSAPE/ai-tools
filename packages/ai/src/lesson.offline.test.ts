import {describe,expect,it} from 'vitest'
import {pilotRubric} from '@psape/domain'
import {suggestLessonOffline} from './lesson'

describe('suggestLessonOffline',()=>{
 it('quotes only sentences that are in the lesson',()=>{
  const lesson='Today the aim is to explain the parable of the sower. Students discuss in pairs what the seed means. This week, try one small act of kindness at work.'
  const r=suggestLessonOffline(lesson,pilotRubric)
  expect(r.criteria).toHaveLength(pilotRubric.length)
  for(const c of r.criteria){
   if(c.level>0)expect(lesson).toContain(c.evidence)
   else expect(c.evidence).toBe('')
  }
  expect(r.criteria.some(c=>c.level>0)).toBe(true)
 })
 it('scores nothing for an empty response',()=>{
  expect(suggestLessonOffline('',pilotRubric).criteria.every(c=>c.level===0)).toBe(true)
 })
})
