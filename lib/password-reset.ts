import crypto from "crypto"
import { hashPassword } from "@/lib/auth"
import { prisma } from "@/lib/prisma"

export function hashResetToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex")
}

export async function issuePasswordReset(email: string) {
  const token = crypto.randomBytes(32).toString("base64url")
  const now = Date.now()
  const normalizedEmail = email.toLowerCase()
  await prisma.passwordResetToken.deleteMany({ where: { email: normalizedEmail } })
  await prisma.passwordResetToken.create({ data: { email: normalizedEmail, tokenHash: hashResetToken(token), expiresAt: new Date(now + 30 * 60 * 1000) } })
  return token
}

export async function consumePasswordReset(token: string, password: string) {
  const tokenHash = hashResetToken(token)
  const passwordHash = await hashPassword(password)
  return prisma.$transaction(async (tx) => {
    // Deleting the unexpired token claims it inside the same transaction as the
    // password update. Concurrent requests can return its email at most once.
    const claimed = await tx.$queryRaw<Array<{ email: string }>>`
      DELETE FROM password_reset_tokens
      WHERE token_hash = ${tokenHash} AND expires_at > ${new Date()}
      RETURNING email
    `
    const email = claimed[0]?.email
    if (!email) return false
    const user = await tx.user.findUnique({ where: { email }, select: { id: true } })
    if (!user) return false
    await tx.user.update({ where: { id: user.id }, data: { passwordHash } })
    // A reset should invalidate every session created with the old password.
    await tx.session.deleteMany({ where: { userId: user.id } })
    return true
  })
}
