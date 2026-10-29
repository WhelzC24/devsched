// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import SubmissionReviewEditor from './SubmissionReviewEditor'
afterEach(cleanup)
const submission={id:'s',task_id:'task',student_id:'student',content:'Original work',attachment_url:null,status:'submitted' as const,grade:null,feedback:null,submitted_at:'',updated_at:'2026-10-25T00:00:00Z',profiles:null}
it('blocks a stale review after realtime resubmission until the reviewer explicitly reloads',()=>{
  const save=vi.fn()
  const view=render(<SubmissionReviewEditor submission={submission} online onSave={save}/>)
  fireEvent.change(screen.getByLabelText('Grade'),{target:{value:'10'}})
  const next={...submission,content:'Revised work',updated_at:'2026-10-25T01:00:00Z'}
  view.rerender(<SubmissionReviewEditor submission={next} online onSave={save}/>)
  expect((screen.getByRole('button',{name:'Save review'}) as HTMLButtonElement).disabled).toBe(true)
  expect(save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button',{name:'Reload review and discard draft'}))
  expect((screen.getByLabelText('Grade') as HTMLInputElement).value).toBe('')
})

it('preserves and saves a zero grade as a deliberate score',async()=>{
  const graded={...submission,status:'graded' as const,grade:0}
  const save=vi.fn().mockResolvedValue(graded)
  render(<SubmissionReviewEditor submission={graded} online onSave={save}/>)
  expect((screen.getByLabelText('Grade') as HTMLInputElement).value).toBe('0')
  fireEvent.click(screen.getByRole('button',{name:'Save review'}))
  await waitFor(()=>expect(save).toHaveBeenCalledWith(graded,'0',''))
})
