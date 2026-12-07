export function selectNotificationBatch<T extends { availableAt: string }>(events: T[], limit: number) {
  const safeLimit = Number.isInteger(limit) ? Math.max(0, limit) : 0
  const ordered = [...events].sort((a, b) => a.availableAt.localeCompare(b.availableAt))
  return { batch: ordered.slice(0, safeLimit), remaining: Math.max(0, ordered.length - safeLimit) }
}
