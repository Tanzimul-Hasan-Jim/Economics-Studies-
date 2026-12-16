const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const MAIN_ADMIN_USER_ID = "6b0a4c05-a06d-4ee7-97d3-57d48877cbd4"

/** Authority is tied to the immutable user UUID configured by the owner, never an email address. */
export function isMainAdminUser(userId: string | null | undefined, configuredUserId = MAIN_ADMIN_USER_ID) {
  const configured = configuredUserId?.trim()
  return Boolean(userId && configured && UUID_PATTERN.test(userId) && UUID_PATTERN.test(configured) && userId.toLowerCase() === configured.toLowerCase())
}

export function canManageAdminAccounts(userId: string | null | undefined, configuredUserId = MAIN_ADMIN_USER_ID) {
  return isMainAdminUser(userId, configuredUserId)
}

export function canManageAdminAccount(actorId: string | null | undefined, targetId: string | null | undefined, configuredUserId = MAIN_ADMIN_USER_ID) {
  return canManageAdminAccounts(actorId, configuredUserId)
    && Boolean(targetId && UUID_PATTERN.test(targetId) && targetId.toLowerCase() !== configuredUserId?.trim().toLowerCase() && targetId.toLowerCase() !== actorId?.toLowerCase())
}
