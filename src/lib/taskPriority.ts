const ranks: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 }

export function compareTaskPriority(a: { priority: string | null }, b: { priority: string | null }): number {
  return (ranks[a.priority ?? ''] ?? 4) - (ranks[b.priority ?? ''] ?? 4)
}
