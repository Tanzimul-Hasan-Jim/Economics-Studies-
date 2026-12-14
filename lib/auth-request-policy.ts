import { z } from "zod"

/** Only credentials are accepted from a login request. Unknown client fields, including role, are discarded. */
export const loginCredentialsSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters long."),
}).strip()

/** Public registration is always a student flow; role is deliberately not part of this schema. */
export const publicRegistrationSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters long."),
  email: z.string().trim().email("Please provide a valid email address."),
  phoneNumber: z.string().trim().min(7, "Enter a valid mobile number.").max(24).regex(/^[+0-9()\s-]+$/, "Enter a valid mobile number.").refine((value) => {
    const digitCount = value.replace(/\D/g, "").length
    return digitCount >= 7 && digitCount <= 20
  }, "Enter a valid mobile number."),
  password: z.string().min(10, "Password must be at least 10 characters long.").max(128),
}).strip()

export type LoginAccount = {
  role: "STUDENT" | "ADMIN"
  accountStatus?: "PENDING" | "APPROVED" | "REJECTED"
  suspendedUntil?: Date | null
}

export type LoginRestriction = "SUSPENDED" | "NOT_APPROVED"

/** Applies the existing approval and suspension rules to the role loaded from the database. */
export function getLoginRestriction(account: LoginAccount, now = new Date()): LoginRestriction | null {
  if (account.role === "STUDENT" && account.suspendedUntil && account.suspendedUntil > now) return "SUSPENDED"
  if (account.role === "STUDENT" && account.accountStatus === "REJECTED") return "NOT_APPROVED"
  if (account.role === "ADMIN" && account.accountStatus !== "APPROVED") return "NOT_APPROVED"
  return null
}

export function isConfiguredBootstrapAdminEmail(loginEmail: string, configuredAdminEmail: string | undefined) {
  const configured = configuredAdminEmail?.trim().toLowerCase()
  return Boolean(configured && loginEmail.trim().toLowerCase() === configured)
}

export function getLoginDestination(role: LoginAccount["role"], requestedNext: string | null, origin: string) {
  const dashboard = role === "ADMIN" ? "/admin" : "/dashboard"
  if (role === "ADMIN" || !requestedNext) return dashboard

  try {
    const destination = new URL(requestedNext, origin)
    if (destination.origin !== origin) return dashboard
    if (role === "STUDENT" && destination.pathname.startsWith("/admin")) return dashboard
    return `${destination.pathname}${destination.search}${destination.hash}`
  } catch {
    return dashboard
  }
}
