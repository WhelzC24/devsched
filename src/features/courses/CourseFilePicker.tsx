import { FileText, UploadCloud } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/base/buttons/button'
import { ASSIGNMENT_FILE_TYPES } from './assignmentAttachments'

type Props = {
  id: string
  label: string
  hint: string
  files: File[]
  disabled: boolean
  multiple?: boolean
  onSelect: (files: File[]) => void
}

export function CourseFilePicker({ id, label, hint, files, disabled, multiple, onSelect }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return <div className="tw:grid tw:min-w-0 tw:gap-3 tw:rounded-lg tw:bg-muted/40 tw:p-3">
    <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3">
      <div className="tw:min-w-0 tw:flex-1 tw:basis-40">
        <p id={id + '-label'} className="tw:mb-1 tw:text-sm tw:font-semibold">{label}</p>
        <p id={id + '-hint'} className="tw:mb-0 tw:text-xs tw:text-muted-foreground">{hint}</p>
      </div>
      <input ref={input} id={id} type="file" hidden multiple={multiple} disabled={disabled}
        aria-labelledby={id + '-label'} accept={Object.keys(ASSIGNMENT_FILE_TYPES).map(type => '.' + type).join(',')}
        onChange={event => {
          onSelect(Array.from(event.currentTarget.files ?? []))
          event.currentTarget.value = ''
        }} />
      <Button type="button" color="secondary" size="sm" iconLeading={UploadCloud} aria-describedby={id + '-hint'}
        isDisabled={disabled} onClick={() => input.current?.click()}>{files.length ? 'Replace selection' : multiple ? 'Choose files' : 'Choose file'}</Button>
    </div>
    {files.length > 0 && <div className="tw:flex tw:flex-wrap tw:items-start tw:gap-2 tw:rounded-md tw:bg-card tw:p-2">
      <ul aria-label="Selected files" className="tw:m-0 tw:grid tw:min-w-0 tw:flex-1 tw:basis-36 tw:list-none tw:gap-2 tw:p-0">
        {files.map((file, index) => <li key={index} className="tw:flex tw:items-start tw:gap-2 tw:text-sm">
          <FileText aria-hidden="true" size={16} className="tw:mt-0.5 tw:shrink-0 tw:text-primary" />
          <span className="tw:min-w-0 tw:[overflow-wrap:anywhere]">{file.name}</span>
        </li>)}
      </ul>
      <Button type="button" color="tertiary" size="sm" isDisabled={disabled} onClick={() => onSelect([])}>Clear selection</Button>
    </div>}
  </div>
}
