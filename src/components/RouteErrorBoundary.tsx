import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/base/buttons/button'

interface RouteErrorBoundaryProps {
  children: ReactNode
  /** Human-readable label for the failing area (e.g. "My Tasks"), used in the recovery copy. */
  surface: string
}

interface RouteErrorBoundaryState {
  hasError: boolean
  chunkLoadFailed: boolean
}

/**
 * Catches render-time exceptions inside a single page subtree and swaps in a recovery
 * panel instead of letting the exception unmount the whole app. React only supports
 * error boundaries as class components (`getDerivedStateFromError` +
 * `componentDidCatch`), so this is deliberately the one class component in the app.
 *
 * Rendered inside `Layout`, so the sidebar, top bar and bottom nav survive the failure
 * and the user can still navigate away — which matters most in the installed PWA, where
 * there is no browser reload button to fall back on.
 *
 * Callers reset a stuck boundary by keying the element on the current pathname.
 */
export default class RouteErrorBoundary extends Component<RouteErrorBoundaryProps, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { hasError: false, chunkLoadFailed: false }
  private reloadRequested = false

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return { hasError: true, chunkLoadFailed: /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|loading chunk .+ failed/i.test(error.message) }
  }

  componentDidMount() { window.addEventListener('online', this.handleReconnect) }
  componentWillUnmount() { window.removeEventListener('online', this.handleReconnect) }

  private reloadPage = () => {
    if (this.reloadRequested) return
    this.reloadRequested = true
    window.location.reload()
  }

  private handleReconnect = () => {
    if (this.state.chunkLoadFailed) this.reloadPage()
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Local console only — nothing is reported to any external service (thesis scope).
    console.error(`[RouteErrorBoundary] ${this.props.surface} failed to render`, error, info.componentStack)
  }

  private handleRetry = () => {
    if (this.state.chunkLoadFailed) {
      if (navigator.onLine) this.reloadPage()
    } else this.setState({ hasError: false })
  }

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <div data-ds-ui=""
        role="alert"
        aria-live="assertive"
        className="tw:border tw:border-dashed tw:rounded-lg tw:p-6 tw:text-center"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--card)' }}
      >
        <AlertTriangle size={24} className="tw:block tw:mx-auto tw:mb-2" style={{ color: 'var(--muted-foreground)', opacity: 0.6 }} aria-hidden="true" />
        <h2 className="tw:font-semibold tw:mb-1" style={{ fontSize: '.875rem', color: 'var(--foreground)' }}>
          {this.state.chunkLoadFailed && !navigator.onLine ? 'This page is unavailable while offline' : `Something went wrong loading ${this.props.surface}`}
        </h2>
        <p className="tw:mx-auto tw:mb-4" style={{ fontSize: '.8125rem', color: 'var(--muted-foreground)', maxWidth: '26rem' }}>
          {this.state.chunkLoadFailed
            ? 'The page could not finish loading. Reconnect to reload it, or reload now if you are already online.'
            : 'This page could not be displayed. Nothing you saved has been lost - you can try again, or move on to another part of DevSched.'}
        </p>
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-center tw:gap-2">
          <Button color="primary" size="sm" iconLeading={RotateCcw} onClick={this.handleRetry} isDisabled={this.state.chunkLoadFailed && !navigator.onLine}>
            {this.state.chunkLoadFailed ? 'Reload page' : 'Try again'}
          </Button>
          <Button color="secondary" size="sm" href="/dashboard">
            Back to Dashboard
          </Button>
        </div>
      </div>
    )
  }
}
