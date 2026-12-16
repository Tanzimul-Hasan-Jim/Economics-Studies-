import crypto from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { createUserSession, ensureBootstrapAdmin, getUserByEmail, shouldUseSecureCookie, verifyPassword } from "@/lib/auth"
import { getLoginDestination, getLoginRestriction, isConfiguredBootstrapAdminEmail, loginCredentialsSchema } from "@/lib/auth-request-policy"
import { prisma } from "@/lib/prisma"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { consumeRateLimit, getRequestClientKey } from "@/lib/shared-rate-limit"

export async function POST(request: Request) {
  try {
    const body = await readBoundedJson(request, 4 * 1024)
    if (!body.ok) {
      const error = boundedJsonError(body)
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    const parsed = loginCredentialsSchema.safeParse(body.value)

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password.", errorCode: "INVALID_CREDENTIALS" }, { status: 400 })
    }

    const { email, password } = parsed.data
    const ipRate = await consumeRateLimit(`login:ip:${getRequestClientKey(request)}`, 50, 15 * 60_000)
    if (!ipRate.allowed) return NextResponse.json({ error: "Too many sign-in attempts. Try again later.", errorCode: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSeconds) } })
    const emailRate = await consumeRateLimit(`login:email:${email.toLowerCase()}`, 10, 15 * 60_000)
    if (!emailRate.allowed) return NextResponse.json({ error: "Too many sign-in attempts. Try again later.", errorCode: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": String(emailRate.retryAfterSeconds) } })
    if (isConfiguredBootstrapAdminEmail(email, process.env.ADMIN_EMAIL)) await ensureBootstrapAdmin()
    const user = await getUserByEmail(email)

    if (!user) return NextResponse.json({ error: "Invalid email or password.", errorCode: "INVALID_CREDENTIALS" }, { status: 401 })

    const validPassword = await verifyPassword(password, user.passwordHash)
    if (!validPassword) {
      return NextResponse.json({ error: "Invalid email or password.", errorCode: "INVALID_CREDENTIALS" }, { status: 401 })
    }
    const restriction = getLoginRestriction(user)
    if (restriction === "SUSPENDED") {
      const appeal = await prisma.suspensionAppeal.findFirst({ where: { studentId: user.id, status: "PENDING" }, select: { id: true } })
      return NextResponse.json({ error: "This account is temporarily suspended.", errorCode: "ACCOUNT_SUSPENDED", suspensionAppealRequired: true, appealPending: Boolean(appeal), suspendedUntil: user.suspendedUntil?.toISOString() }, { status: 423 })
    }
    if (restriction === "NOT_APPROVED") {
      return NextResponse.json({ error: "Invalid email or password.", errorCode: "INVALID_CREDENTIALS" }, { status: 401 })
    }

    const cookieStore = await cookies()
    const deviceCookie = cookieStore.get("economics_device")?.value
    const validDeviceId = deviceCookie && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceCookie)
    const deviceId = validDeviceId ? deviceCookie : crypto.randomUUID()
    const session = await createUserSession(user.id, deviceId)
    if (session.status === "suspended") {
      return NextResponse.json({ error: "This account is temporarily suspended.", errorCode: "ACCOUNT_SUSPENDED", suspensionAppealRequired: true, appealPending: false, suspendedUntil: session.suspendedUntil.toISOString() }, { status: 423 })
    }
    if (session.status === "inactive") {
      return NextResponse.json({ error: "Invalid email or password.", errorCode: "INVALID_CREDENTIALS" }, { status: 401 })
    }
    if (session.status !== "created") return NextResponse.json({ error: "Unable to create a sign-in session.", errorCode: "SIGN_IN_UNAVAILABLE" }, { status: 500 })

    if (!validDeviceId) cookieStore.set("economics_device", deviceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(request),
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    })
    cookieStore.set("economics_session", session.token, {
      httpOnly: true,
      sameSite: "lax",
      secure: shouldUseSecureCookie(request),
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    })

    return NextResponse.json({
      success: true,
      redirectTo: getLoginDestination(user.role, new URL(request.url).searchParams.get("next"), new URL(request.url).origin),
      user: {
        id: user.id,
        name: user.name,
      },
    })
  } catch (error) {
    console.error("Sign-in failed.", error)
    return NextResponse.json(
      { error: "Unable to sign in right now. Please try again later.", errorCode: "SIGN_IN_UNAVAILABLE" },
      { status: 500 },
    )
  }
}
