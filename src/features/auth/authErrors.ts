/** Keep transport details out of user-facing authentication feedback. */
export function authErrorMessage(error: unknown, online: boolean): string {
  if (!online) return 'You are offline. Connect to the internet and try again.'
  const detail = error && typeof error === 'object' ? error as { code?: string; status?: number; message?: string } : {}
  if (detail.status === 429 || detail.code?.includes('rate_limit')) return 'Too many attempts. Please wait before trying again.'
  if (detail.code === 'invalid_credentials' || detail.message?.includes('Invalid login credentials')) return 'Invalid email or password. Please try again.'
  if (detail.code === 'email_not_confirmed') return 'Confirm your email before signing in. Check your inbox or resend the confirmation email.'
  if (detail.message?.includes('fetch') || detail.message?.includes('Network')) return 'Connection lost. Check your internet connection and try again.'
  if (detail.code === 'weak_password' || detail.message?.startsWith('Password should be at least')) return detail.message || 'Please choose a password that meets the requirements.'
  return 'Authentication could not be completed. Please try again.'
}
