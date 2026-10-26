// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
const mock=vi.hoisted(()=>({ user:{id:'student',role:'student'}, rows:[] as Array<Record<string,unknown>> }))
vi.mock('../chat/ChatWorkspace', () => ({ ChatWorkspace: ({ scope }: { scope: { kind: string; id: string } }) => <div><h2>{scope.kind === 'course' ? 'Course chat' : 'Group chat'}</h2><textarea aria-label="Chat draft" /></div> }))
vi.mock('../../hooks/useAuth',()=>({default:()=>({user:mock.user})}))
vi.mock('../../hooks/useOnlineStatus',()=>({default:()=>true}))
vi.mock('../../hooks/useRealtimeRefresh',()=>({useRealtimeRefresh:()=>{}}))
vi.mock('../../lib/profilePii',()=>({getProfiles:async()=>new Map([['student',{full_name:'Student',email:'student@example.test'}]])}))
vi.mock('../../lib/supabase',()=>({supabase:{
  from:(table:string)=>{
    const data=()=>table==='tasks'?['a','b'].map(id=>({id,title:`Assignment ${id}`,description:'Instructions',status:'todo',priority:'medium',due_date:null,created_by:'teacher',assigned_to:null,updated_at:'2026-10-25T00:00:00Z',max_points:100})):table==='assignment_submissions'?mock.rows:table==='enrollments'?[{id:'enrollment',student_id:'student'}]:[]
    const query={select:()=>query,eq:()=>query,in:()=>query,not:()=>query,or:()=>query,order:()=>query,range:()=>query,
      maybeSingle:async()=>{if(mock.rows.length)await new Promise(resolve=>setTimeout(resolve,20));return{data:{id:'section',name:'Course',code:'QA',instructor_id:'teacher'},error:null}},
      then:(resolve:(value:unknown)=>unknown)=>Promise.resolve({data:data(),error:null}).then(resolve)}
    return query
  },
  rpc:async(_name:string,args:Record<string,unknown>)=>{const row={id:'submission',task_id:args.p_task_id,student_id:'student',content:args.p_content,status:'submitted',grade:null,feedback:null,submitted_at:'2026-10-25T00:00:00Z',updated_at:'2026-10-25T01:00:00Z',attachment_url:null};mock.rows=[row];return{data:row,error:null}},
}}))
import CourseWorkspace from './CourseWorkspaceScreen'
afterEach(()=>{cleanup();mock.rows=[]})
it('retains another assignment draft when one assignment is submitted and refreshed',async()=>{
  render(<MemoryRouter initialEntries={['/courses/section?section=assignments']}><Routes><Route path="/courses/:courseId" element={<CourseWorkspace/>}/></Routes></MemoryRouter>)
  await screen.findByRole('heading',{name:'Assignment a'})
  const editors=screen.getAllByLabelText('Assignment submission')
  fireEvent.change(editors[0],{target:{value:'Submit this answer'}})
  fireEvent.change(editors[1],{target:{value:'Keep this unsent draft'}})
  fireEvent.click(screen.getAllByRole('button',{name:'Submit work'})[0])
  await screen.findByText('Submit this answer',{selector:'p'})
  await waitFor(()=>expect((screen.getAllByLabelText('Assignment submission')[1] as HTMLTextAreaElement).value).toBe('Keep this unsent draft'))
})
