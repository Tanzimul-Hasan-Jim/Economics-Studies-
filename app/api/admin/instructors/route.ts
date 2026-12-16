import { NextResponse } from "next/server"
import { z } from "zod"

import { createUser, getCurrentUser } from "@/lib/auth"
import { canManageAdminAccount, canManageAdminAccounts, MAIN_ADMIN_USER_ID } from "@/lib/main-admin-policy"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

function authorizationError(user: { id: string; role: string } | null) {
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (!canManageAdminAccounts(user.id)) return NextResponse.json({ error: "Only the Main Admin can manage administrator accounts." }, { status: 403 })
  return null
}

export async function GET() {
  const current = await getCurrentUser()
  const denied = authorizationError(current)
  if (denied) return denied

  const [accounts, landing] = await Promise.all([
    prisma.user.findMany({
      where: { role: "ADMIN" },
      select: { id: true, name: true, email: true, accountStatus: true, createdAt: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    getLandingPageSettings(),
  ])
  const mainAdminUserId = MAIN_ADMIN_USER_ID
  return NextResponse.json({
    accounts,
    mainAdminUserId,
    activeAdminCount: accounts.filter((account) => account.accountStatus === "APPROVED").length,
    activeInstructorProfileCount: landing.instructors.filter((profile) => profile.published && !profile.demo).length,
  })
}

export async function POST(request: Request) {
  const current = await getCurrentUser()
  const denied = authorizationError(current)
  if (denied) return denied

  const parsed = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    phoneNumber: z.string().trim().min(7, "Enter a valid mobile number.").max(24).regex(/^[+0-9()\s-]+$/, "Enter a valid mobile number.").refine((value) => { const digits = value.replace(/\D/g, "").length; return digits >= 7 && digits <= 20 }, "Enter a valid mobile number."),
    password: z.string().min(14).max(200),
  }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid instructor details.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  try {
    return NextResponse.json(await createUser({ ...parsed.data, role: "ADMIN", accountStatus: "APPROVED" }), { status: 201 })
  } catch (error) {
    if (error instanceof Error && error.message === "An account with this email already exists.") {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    throw error
  }
}

async function changeAdminStatus(actorId: string, targetId: string, status: "APPROVED" | "REJECTED") {
  return prisma.$transaction(async (tx) => {
    // Serialize account authority changes, using stable lock ordering.
    await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM users
      WHERE id = ${actorId}::uuid OR id = ${targetId}::uuid
      ORDER BY id FOR UPDATE
    `
    const [mainAdmin, target] = await Promise.all([
      tx.user.findUnique({ where: { id: actorId }, select: { id: true, role: true, accountStatus: true } }),
      tx.user.findUnique({ where: { id: targetId }, select: { id: true, email: true, role: true } }),
    ])
    if (!mainAdmin || mainAdmin.role !== "ADMIN" || mainAdmin.accountStatus !== "APPROVED") throw new Error("MAIN_ADMIN_INACTIVE")
    if (!target || target.role !== "ADMIN") throw new Error("ADMIN_NOT_FOUND")
    if (!canManageAdminAccount(actorId, target.id)) throw new Error("PROTECTED_ADMIN")

    const transferredCourses = status === "REJECTED"
      ? (await tx.course.updateMany({ where: { ownerId: target.id }, data: { ownerId: actorId } })).count
      : 0
    await tx.user.update({ where: { id: target.id }, data: { accountStatus: status } })
    if (status === "REJECTED") {
      await tx.session.deleteMany({ where: { userId: target.id } })
      await tx.passwordResetToken.deleteMany({ where: { email: target.email } })
      await tx.passwordResetRequest.deleteMany({ where: { email: target.email } })
    }
    return { id: target.id, accountStatus: status, transferredCourses }
  })
}

export async function PATCH(request: Request) {
  const current = await getCurrentUser()
  const denied = authorizationError(current)
  if (denied) return denied
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  const parsed = z.object({ id: z.string().uuid(), accountStatus: z.enum(["APPROVED", "REJECTED"]) }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid account and status." }, { status: 400 })
  if (!canManageAdminAccount(current.id, parsed.data.id)) return NextResponse.json({ error: "The Main Admin account cannot be modified." }, { status: 403 })
  try {
    return NextResponse.json(await changeAdminStatus(current.id, parsed.data.id, parsed.data.accountStatus))
  } catch (error) {
    if (error instanceof Error && error.message === "ADMIN_NOT_FOUND") return NextResponse.json({ error: "Administrator account not found." }, { status: 404 })
    if (error instanceof Error && (error.message === "PROTECTED_ADMIN" || error.message === "MAIN_ADMIN_INACTIVE")) return NextResponse.json({ error: "This protected administrator account cannot be changed." }, { status: 409 })
    throw error
  }
}

export async function DELETE(request: Request) {
  const current = await getCurrentUser()
  const denied = authorizationError(current)
  if (denied) return denied
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  const parsed = z.object({ id: z.string().uuid() }).safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid administrator account." }, { status: 400 })
  if (!canManageAdminAccount(current.id, parsed.data.id)) return NextResponse.json({ error: "The Main Admin account cannot be removed." }, { status: 403 })
  try {
    const result = await changeAdminStatus(current.id, parsed.data.id, "REJECTED")
    return NextResponse.json({ ...result, removed: true })
  } catch (error) {
    if (error instanceof Error && error.message === "ADMIN_NOT_FOUND") return NextResponse.json({ error: "Administrator account not found." }, { status: 404 })
    if (error instanceof Error && (error.message === "PROTECTED_ADMIN" || error.message === "MAIN_ADMIN_INACTIVE")) return NextResponse.json({ error: "This protected administrator account cannot be removed." }, { status: 409 })
    throw error
  }
}
