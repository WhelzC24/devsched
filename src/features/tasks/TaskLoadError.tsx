export function TaskLoadError({ error, onRetry }: { error: string | null; onRetry: () => Promise<void> }) {
  return error ? <div role="alert" className="alert alert-danger">Could not load tasks: {error} <button className="btn btn-sm btn-outline-danger" onClick={() => void onRetry()}>Retry</button></div> : null
}
