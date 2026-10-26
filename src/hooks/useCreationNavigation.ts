import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { focusWorkspaceElement } from '../features/tasks/taskNavigation'
import './creationNavigation.css'

export type CreationContext = { accountId: string | null | undefined; scopeKey: string; locationKey: string; version: number; requestKey?: string; ids: readonly string[] }
export type CreatedItemTarget = { id: string; href: string; elementId: string; label: string }
type CreatedItemIntent = CreatedItemTarget & { accountId: string; nonce: string }

function routeState(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function readIntent(value: unknown): CreatedItemIntent | null {
  if (!value || typeof value !== 'object') return null
  const fields = value as Record<string, unknown>
  return ['id', 'href', 'elementId', 'label', 'accountId', 'nonce'].every(key => typeof fields[key] === 'string' && fields[key]) ? fields as CreatedItemIntent : null
}

export function useCreationNavigation({ accountId, scopeKey }: { accountId: string | null | undefined; scopeKey: string }) {
  const location = useLocation()
  const navigate = useNavigate()
  const current = useRef({ accountId, scopeKey, locationKey: location.key, state: location.state as unknown, version: 0, mounted: true })
  const pending = useRef(new Map<string, readonly string[]>())
  useLayoutEffect(() => {
    if (current.current.accountId !== accountId || current.current.scopeKey !== scopeKey) pending.current.clear()
    Object.assign(current.current, { accountId, scopeKey, locationKey: location.key, state: location.state, mounted: true })
    const owner = current.current
    return () => { owner.mounted = false }
  }, [accountId, scopeKey, location.key, location.state])
  const begin = useCallback((requestKey?: string, count = 1): CreationContext => {
    const owner = current.current
    const retained = requestKey === undefined ? undefined : pending.current.get(requestKey)
    const ids = retained?.length === count ? retained : Array.from({ length: count }, () => crypto.randomUUID())
    if (requestKey !== undefined) pending.current.set(requestKey, ids)
    return { accountId: owner.accountId, scopeKey: owner.scopeKey, locationKey: owner.locationKey, version: ++owner.version, requestKey, ids }
  }, [])
  const isCurrent = useCallback((context: CreationContext) => {
    const owner = current.current
    return owner.mounted && Boolean(owner.accountId) && owner.accountId === context.accountId && owner.scopeKey === context.scopeKey && owner.locationKey === context.locationKey && owner.version === context.version
  }, [])
  const reveal = useCallback((context: CreationContext, target: CreatedItemTarget) => {
    const owner = current.current
    if (context.requestKey !== undefined && pending.current.get(context.requestKey) === context.ids) pending.current.delete(context.requestKey)
    if (!isCurrent(context) || !owner.accountId) return
    if (!target.id || !target.elementId || !target.href.startsWith('/') || target.href.startsWith('//')) return
    navigate(target.href, { state: { ...routeState(owner.state), createdItem: { ...target, accountId: owner.accountId, nonce: crypto.randomUUID() } satisfies CreatedItemIntent } })
  }, [navigate, isCurrent])
  return { begin, isCurrent, reveal }
}

function isVisible(element: HTMLElement) {
  if (element.closest('[hidden], [inert]')) return false
  for (let node: HTMLElement | null = element; node; node = node.parentElement) {
    const style = window.getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return false
  }
  return true
}

export function useCreatedItemFocus(accountId: string | null | undefined) {
  const location = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    const state = routeState(location.state)
    const intent = readIntent(state.createdItem)
    if (!intent || !accountId) return
    const consume = () => {
      const next = { ...state }
      delete next.createdItem
      navigate(`${location.pathname}${location.search}${location.hash}`, { replace: true, state: next })
    }
    if (intent.accountId !== accountId) { consume(); return }
    let handled = false
    let frame: number | undefined
    let notice: string | number | undefined
    const readyElement = () => {
      const element = document.getElementById(intent.elementId)
      if (!element || !isVisible(element)) return null
      const dialogs = document.querySelectorAll<HTMLElement>('dialog[open], [role="dialog"][aria-modal="true"]')
      if (Array.from(dialogs).some(dialog => isVisible(dialog) && !dialog.contains(element))) return null
      return element
    }
    const attempt = () => {
      if (handled || frame !== undefined || !readyElement()) return
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => {
          frame = undefined
          const element = readyElement()
          if (handled || !element) return
          handled = true
          const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          element.classList.add('created-item-reveal')
          focusWorkspaceElement(element, reduced ? 'instant' : 'smooth')
          window.setTimeout(() => element.classList.remove('created-item-reveal'), 1500)
          if (notice !== undefined) toast.dismiss(notice)
          consume()
        })
      })
    }
    const observer = new MutationObserver(attempt)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'inert', 'open', 'style', 'class', 'aria-hidden'] })
    const timeout = window.setTimeout(() => {
      if (!handled) notice = toast.info(`${intent.label} saved`, { description: 'The saved item is not visible yet. Use the view retry control if loading failed.' })
    }, 7000)
    attempt()
    return () => {
      observer.disconnect()
      window.clearTimeout(timeout)
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      if (notice !== undefined) toast.dismiss(notice)
    }
  }, [accountId, location.key, location.pathname, location.search, location.hash, location.state, navigate])
}
