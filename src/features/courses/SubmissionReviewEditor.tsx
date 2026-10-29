import { Input as UiInput } from '@/components/ui/input'
import './course-presentation.css'
import { useState } from 'react'
import { Button } from '@/components/base/buttons/button'
import type { AssignmentSubmission } from './courseWorkspaceTypes'
type Props={submission:AssignmentSubmission;online:boolean;onSave:(base:AssignmentSubmission,grade:string,feedback:string)=>Promise<AssignmentSubmission>}
export default function SubmissionReviewEditor({submission,online,onSave}:Props){
  const [base,setBase]=useState(submission)
  const [grade,setGrade]=useState(submission.grade?.toString()??'')
  const [feedback,setFeedback]=useState(submission.feedback??'')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const stale=base.updated_at!==submission.updated_at
  const save=async(returned=false)=>{
    if(!online||busy||stale)return
    setBusy(true);setError('')
    try{const saved=await onSave(base,returned?'':grade,feedback);setBase(saved);setGrade(saved.grade?.toString()??'');setFeedback(saved.feedback??'')}
    catch(cause){setError(cause instanceof Error?cause.message:'Review was not saved. Retry.')}
    finally{setBusy(false)}
  }
  return <div data-ds-ui="" className="tw:mt-4 tw:flex tw:flex-col tw:gap-2">
    {stale&&<div role="status" className="tw:border tw:rounded-md tw:p-2"><p>The student submission or review changed. Check the new work before grading it.</p><Button size="sm" color="secondary" isDisabled={busy} onClick={()=>{setBase(submission);setGrade(submission.grade?.toString()??'');setFeedback(submission.feedback??'');setError('')}}>Reload review and discard draft</Button></div>}
    <div className="ds-course-grid ds-course-gap-2">
      <div className="ds-course-full ds-course-quarter"><label htmlFor={`grade-${submission.id}`}>Grade</label><UiInput className="" id={`grade-${submission.id}`} type="number" min="0" step="0.01" value={grade} onChange={e=>setGrade(e.target.value)} disabled={busy}/></div>
      <div className="ds-course-full ds-course-md-half"><label htmlFor={`feedback-${submission.id}`}>Feedback</label><UiInput className="" id={`feedback-${submission.id}`} value={feedback} onChange={e=>setFeedback(e.target.value)} disabled={busy}/></div>
      <div className="ds-course-full ds-course-quarter tw:self-end"><Button size="sm" className="tw:w-full tw:justify-center" isDisabled={!online||busy||stale} isLoading={busy} onClick={()=>save()}>Save review</Button>
        {submission.status==='graded'&&<Button size="sm" color="secondary" className="tw:mt-2 tw:w-full tw:justify-center" isDisabled={!online||busy||stale} onClick={()=>save(true)}>Return for revision</Button>}
      </div>
    </div>
    {error&&<p role="alert">{error}</p>}
  </div>
}
