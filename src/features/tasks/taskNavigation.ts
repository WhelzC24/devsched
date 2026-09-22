import { useEffect, useRef } from 'react'

type ScopedTask = {
  id: string
  section_id: string | null
  project_id: string | null
}

export function taskWorkspaceHref(task: ScopedTask) {
  if (task.project_id) return `/projects/${encodeURIComponent(task.project_id)}?task=${encodeURIComponent(task.id)}`
  if (task.section_id) return `/courses/${encodeURIComponent(task.section_id)}#assignment-${encodeURIComponent(task.id)}`
  return `/tasks?task=${encodeURIComponent(task.id)}`
}

export function assignmentIdFromHash(hash: string) {
  if (!hash.startsWith('#assignment-')) return null
  try {
    return decodeURIComponent(hash.slice('#assignment-'.length)) || null
  } catch {
    return null
  }
}

export function useLinkedElementFocus(linkKey: string, elementId: string | null, ready: boolean) {
  const handledLink = useRef<string | null>(null)

  useEffect(() => {
    if (!ready || !elementId || handledLink.current === linkKey) return
    const element = document.getElementById(elementId)
    if (!element) return
    element.focus({ preventScroll: true })
    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    handledLink.current = linkKey
  }, [elementId, linkKey, ready])
}
