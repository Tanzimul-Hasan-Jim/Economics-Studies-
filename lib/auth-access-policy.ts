export type AuthRole = "ADMIN" | "STUDENT"
export type AuthAccountStatus = "APPROVED" | "PENDING" | "REJECTED"

/** Reject disabled accounts at every session and recovery boundary. */
export function isAccountAuthenticationAllowed(
  account: { role: AuthRole; accountStatus?: AuthAccountStatus | null } | null | undefined,
) {
  if (!account || account.accountStatus === "REJECTED") return false
  if (account.role === "ADMIN") return account.accountStatus === "APPROVED"
  return true
}
