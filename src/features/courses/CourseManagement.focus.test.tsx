// @vitest-environment jsdom
import { useRef, useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
vi.mock('../../lib/supabase',()=>({supabase:{rpc:vi.fn(async(name:string)=>({error:null,data:name==='course_deletion_preview'?{name:'Disposable course',revision:1,counts:{assignments:0}}:{deleted:true}}))}}))
import { CourseManagement } from './CourseManagement'
afterEach(cleanup)
function Harness(){
  const heading=useRef<HTMLHeadingElement>(null)
  const [deleted,setDeleted]=useState(false)
  return <><h2 ref={heading} tabIndex={-1}>Archived courses</h2>{!deleted&&<CourseManagement focusFallbackRef={heading} course={{id:'course',name:'Disposable course',year_level:null,section:null,archived_at:'2026-10-29',management_revision:1}} online onChanged={()=>setDeleted(true)}/>}</>
}
it('returns focus to the stable course list heading after its deleted card disappears',async()=>{
  render(<Harness/>);
  const opener=screen.getByRole('button',{name:'Permanently Delete'});opener.focus();fireEvent.click(opener)
  fireEvent.change(await screen.findByLabelText('Type the course name'),{target:{value:'Disposable course'}})
  fireEvent.click(screen.getByRole('button',{name:'Delete Course Permanently'}))
  await waitFor(()=>expect(document.activeElement).toBe(screen.getByRole('heading',{name:'Archived courses'})))
})
