import {describe,expect,it} from 'vitest'
import {pilotRubric} from '@psape/domain'
import {suggestLessonOffline,teacherNote} from './lesson'
import {matchGuidance} from './context'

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
 it('matches whole words, ignores negated sentences and uses each sentence once',()=>{
  const level=(text:string,id:string)=>suggestLessonOffline(text,pilotRubric).criteria.find(c=>c.id===id)!.level
  expect(level('Nobody said anything.','understanding')).toBe(0)
  expect(level('I will not plan anything.','next-step')).toBe(0)
  expect(level('They made a claim about the explanation.','objective')).toBe(0)
  const sample='The objective today is to explain the parable of the sower and what it means for our own lives. Thandi explained in her own words that the seed on the path is the word that never takes root, and she gave an example from her week. Next week we will meet on Tuesday, and each person will practise sharing the story with one friend before then.'
  const r=suggestLessonOffline(sample,pilotRubric)
  expect(r.criteria.map(c=>c.level)).toEqual([2,2,2])
  expect(new Set(r.criteria.map(c=>c.evidence)).size).toBe(3)
  expect(r.criteria[0].reason).not.toMatch(/Matched/)
 })
 it('writes a short note to the teacher from the confirmed levels',()=>{
  const note=teacherNote([{id:'objective',level:2,evidence:'The aim is to learn the parable.'},{id:'understanding',level:1,evidence:'We talked.'},{id:'next-step',level:0}])
  expect(note).toMatch(/^Thank you/)
  expect(note).toContain('“The aim is to learn the parable”.')
  expect(note).toContain('To make it stronger, end with one concrete action')
  expect(note).toContain('After that, write down one thing a learner said or did')
  expect(teacherNote([{id:'objective',level:2}])).toBe('')
 })
 it('reuses an approved answer offline only when it clearly matches the question',()=>{
  const items=[{id:'1',kind:'Example' as const,title:'Group A progression',body:'Group A progression is slow because of the holiday break.'},{id:'2',kind:'Instruction' as const,title:'Tone',body:'Be kind.'}]
  expect(matchGuidance(items,'Why is group A progression slow?')?.id).toBe('1')
  expect(matchGuidance(items,'How are exams going?')).toBeUndefined()
 })
})
