import crypto from "crypto"
import { isAccountAuthenticationAllowed } from "@/lib/auth-access-policy"
import { hashPassword } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export function hashResetToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export async function issuePasswordReset(email: string) {
  const normalizedEmail = email.toLowerCase()
  return prisma.$transaction(async (tx) => {
    const accounts = await tx.$queryRaw<Array<{ id: string; email: string; role: "ADMIN" | "STUDENT"; account_status: "APPROVED" | "PENDING" | "REJECTED" }>>`
      SELECT id, email, role::text AS role, account_status::text AS account_status
      FROM users WHERE email = ${normalizedEmail} FOR UPDATE
    `
    const account = accounts[0]
    if (!account || !isAccountAuthenticationAllowed({ role: account.role, accountStatus: account.account_status })) {
      if (account) {
        await tx.passwordResetToken.deleteMany({ where: { email: normalizedEmail } })
        await tx.passwordResetRequest.deleteMany({ where: { email: normalizedEmail } })
      }
      return null
    }

    const token = crypto.randomBytes(32).toString("base64url")
    await tx.passwordResetToken.deleteMany({ where: { email: normalizedEmail } })
    await tx.passwordResetRequest.deleteMany({ where: { email: normalizedEmail } })
    await tx.passwordResetToken.create({ data: { email: normalizedEmail, tokenHash: hashResetToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) } })
    return token
  })
}

export async function consumePasswordReset(token: string, password: string) {
  const tokenHash = hashResetToken(token)
  const passwordHash = await hashPassword(password)
  return prisma.$transaction(async (tx) => {
    const candidates = await tx.$queryRaw<Array<{ email: string }>>`
      SELECT email FROM password_reset_tokens
      WHERE token_hash = ${tokenHash} AND expires_at > ${new Date()}
    `
    const email = candidates[0]?.email
    if (!email) return false

    // Lock the account before claiming the token. This uses the same account ->
    // token lock order as issuance, while still making concurrent redemption
    // single-use through the conditional DELETE below.
    const users = await tx.$queryRaw<Array<{ id: string; role: "ADMIN" | "STUDENT"; account_status: "APPROVED" | "PENDING" | "REJECTED" }>>`
      SELECT id, role::text AS role, account_status::text AS account_status
      FROM users WHERE email = ${email} FOR UPDATE
    `
    const user = users[0]
    if (!user || !isAccountAuthenticationAllowed({ role: user.role, accountStatus: user.account_status })) {
      await tx.passwordResetToken.deleteMany({ where: { email } })
      await tx.passwordResetRequest.deleteMany({ where: { email } })
      return false
    }

    const claimed = await tx.$queryRaw<Array<{ email: string }>>`
      DELETE FROM password_reset_tokens
      WHERE token_hash = ${tokenHash} AND email = ${email} AND expires_at > ${new Date()}
      RETURNING email
    `
    if (!claimed[0]) return false

    await tx.user.update({ where: { id: user.id }, data: { passwordHash } })
    // A reset should invalidate every session created with the old password.
    await tx.session.deleteMany({ where: { userId: user.id } })
    return true
  })
}
