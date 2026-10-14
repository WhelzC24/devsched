import { markWelcomeSeen, type WelcomeStorageResult } from './guidance'

const welcomeCompletedInSession = new Set<string>()

export function hasWelcomeCompletionInSession(accountId: string) {
  return welcomeCompletedInSession.has(accountId)
}

export function markWelcomeCompleteForSession(accountId: string, storage?: Storage): WelcomeStorageResult {
  const result = markWelcomeSeen(accountId, storage)
  welcomeCompletedInSession.add(accountId)
  return result
}

export function clearWelcomeCompletionForSession(accountId: string) {
  welcomeCompletedInSession.delete(accountId)
}
