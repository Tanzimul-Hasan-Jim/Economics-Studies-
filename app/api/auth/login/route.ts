import crypto from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { z } from "zod"

import { createUserSession, ensureBootstrapAdmin, getUserByEmail, shouldUseSecureCookie, verifyPassword } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { consumeRateLimit, getRequestClientKey } from "@/lib/shared-rate-limit"

const loginSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters long."),
  role: z.enum(["STUDENT", "ADMIN"]).default("STUDENT"),
})

export async function POST(request: Request) {
  try {
    const body = await readBoundedJson(request, 4 * 1024)
    if (!body.ok) {
      const error = boundedJsonError(body)
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    const parsed = loginSchema.safeParse(body.value)

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid credentials." }, { status: 400 })
    }

    const { email, password, role } = parsed.data
    const ipRate = await consumeRateLimit(`login:ip:${getRequestClientKey(request)}`, 50, 15 * 60_000)
    if (!ipRate.allowed) return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSeconds) } })
    const emailRate = await consumeRateLimit(`login:email:${email.toLowerCase()}`, 10, 15 * 60_000)
    if (!emailRate.allowed) return NextResponse.json({ error: "Too many sign-in attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(emailRate.retryAfterSeconds) } })
    if (role === "ADMIN") await ensureBootstrapAdmin()
    const user = await getUserByEmail(email)

    if (!user || user.role !== role) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 })
    }

    const validPassword = await verifyPassword(password, user.passwordHash)
    if (!validPassword) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 })
    }
    if (role === "STUDENT" && user.suspendedUntil && user.suspendedUntil > new Date()) {
      const appeal = await prisma.suspensionAppeal.findFirst({ where: { studentId: user.id, status: "PENDING" }, select: { id: true } })
      return NextResponse.json({ error: `This account is temporarily suspended until ${user.suspendedUntil.toISOString()}.`, suspensionAppealRequired: true, appealPending: Boolean(appeal), suspendedUntil: user.suspendedUntil.toISOString() }, { status: 423 })
    }
    if (role === "STUDENT" && user.accountStatus === "REJECTED") {
      return NextResponse.json({ error: "এই অ্যাকাউন্টটি অ্যাডমিন অনুমোদন করেননি।" }, { status: 403 })
    }
    if (role === "ADMIN" && user.accountStatus !== "APPROVED") {
      return NextResponse.json({ error: "Administrator account approval is required before sign-in." }, { status: 403 })
    }

    const cookieStore = await cookies()
    const deviceCookie = cookieStore.get("economics_device")?.value
    const validDeviceId = deviceCookie && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(deviceCookie)
    const deviceId = validDeviceId ? deviceCookie : crypto.randomUUID()
    const session = await createUserSession(user.id, deviceId)
    if (session.status === "suspended") {
      return NextResponse.json({ error: `Too many devices are signed in. This account is suspended until ${session.suspendedUntil.toISOString()}.`, suspensionAppealRequired: true, appealPending: false, suspendedUntil: session.suspendedUntil.toISOString() }, { status: 423 })
    }
    if (session.status !== "created") return NextResponse.json({ error: "Unable to create a sign-in session." }, { status: 500 })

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
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    })
  } catch (error) {
    console.error("Sign-in failed.", error)
    return NextResponse.json(
      { error: "Unable to authenticate user. Please try again later." },
      { status: 500 },
    )
  }
}
