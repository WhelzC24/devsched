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

export function focusWorkspaceElement(element: HTMLElement, behavior: ScrollBehavior = 'instant') {
  if (!element.matches('a[href],button,input,textarea,select,[tabindex]')) element.tabIndex = -1
  element.style.scrollMarginBlock = '5rem 6rem'
  element.focus({ preventScroll: true })
  const fontSize = Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize) || 16
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight
  element.scrollIntoView?.({ block: element.getBoundingClientRect().height > viewportHeight - fontSize * 11 ? 'start' : 'center', inline: 'nearest', behavior })
}

export function useLinkedElementFocus(linkKey: string, elementId: string | null, ready: boolean) {
  const handledLink = useRef<string | null>(null)

  useEffect(() => {
    if (!ready || !elementId || handledLink.current === linkKey) return
    const element = document.getElementById(elementId)
    if (!element) return
    focusWorkspaceElement(element)
    handledLink.current = linkKey
  }, [elementId, linkKey, ready])
}
