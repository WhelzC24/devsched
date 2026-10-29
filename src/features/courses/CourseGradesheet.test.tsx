// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import CourseGradesheet from './CourseGradesheet'
afterEach(cleanup)
const assignments=[{id:'task',title:'An assignment with a long descriptive name',max_points:100}]
const students=[{id:'a',name:'Alice',email:'a@example.test'},{id:'b',name:'Bob',email:'b@example.test'}]
it('filters gradesheet rows and exposes export only to authorized staff',()=>{
  render(<CourseGradesheet assignments={assignments} students={students} submissions={[]} canExport />)
  fireEvent.change(screen.getByLabelText('Find a student'),{target:{value:'Alice'}})
  expect(screen.queryByRole('rowheader',{name:'Bob'})).toBeNull()
  expect(screen.getByRole('rowheader',{name:'Alice'})).toBeTruthy()
  expect(screen.getByRole('button',{name:'Export filtered CSV'})).toBeTruthy()
})
it('keeps student mode read-only with no class CSV control',()=>{
  render(<CourseGradesheet assignments={assignments} students={students.slice(0,1)} submissions={[]} canExport={false} />)
  expect(screen.queryByRole('button',{name:'Export filtered CSV'})).toBeNull()
  expect(screen.queryByLabelText('Find a student')).toBeNull()
  expect(screen.getAllByRole('link',{name:'Not submitted'})[0].getAttribute('href')).toBe('#assignment-task')
})

it('lets keyboard users focus the score table scroll region',()=>{
  render(<CourseGradesheet assignments={assignments} students={students} submissions={[]} canExport />)
  expect(screen.getByRole('region',{name:'Scrollable assignment scores'}).tabIndex).toBe(0)
})
