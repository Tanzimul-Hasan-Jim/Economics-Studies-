import { NextResponse } from "next/server"
import { z } from "zod"

import { createUser } from "@/lib/auth"
import { deleteSiteImage, saveSiteImage, SiteImageValidationError, siteImageFilename } from "@/lib/site-image-store"
import { boundedJsonError, readBoundedJson, requestBodyTooLarge } from "@/lib/request-guards"
import { consumeRateLimit, getRequestClientKey } from "@/lib/shared-rate-limit"

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters long."),
  email: z.string().trim().email("Please provide a valid email address."),
  phoneNumber: z.string().trim().min(7, "Enter a valid mobile number.").max(24).regex(/^[+0-9()\s-]+$/, "Enter a valid mobile number.").refine((value) => {
    const digitCount = value.replace(/\D/g, "").length
    return digitCount >= 7 && digitCount <= 20
  }, "Enter a valid mobile number."),
  password: z.string().min(10, "Password must be at least 10 characters long.").max(128),
})

export async function POST(request: Request) {
  try {
    if (requestBodyTooLarge(request, 5 * 1024 * 1024 + 64 * 1024)) return NextResponse.json({ error: "Profile image must be 5 MB or smaller." }, { status: 413 })
    const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data") ?? false
    const formData = isMultipart ? await request.formData() : null
    let body: unknown
    if (formData) {
      body = { name: formData.get("name"), email: formData.get("email"), phoneNumber: formData.get("phoneNumber"), password: formData.get("password") }
    } else {
      const json = await readBoundedJson(request, 8 * 1024)
      if (!json.ok) {
        const error = boundedJsonError(json)
        return NextResponse.json({ error: error.message }, { status: error.status })
      }
      body = json.value
    }
    const parsed = registerSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid registration data.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
    }

    const { name, email, phoneNumber, password } = parsed.data
    const ipRate = await consumeRateLimit(`register:ip:${getRequestClientKey(request)}`, 15, 60 * 60_000)
    if (!ipRate.allowed) return NextResponse.json({ error: "Too many sign-up attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(ipRate.retryAfterSeconds) } })
    const emailRate = await consumeRateLimit(`register:email:${email.toLowerCase()}`, 5, 60 * 60_000)
    if (!emailRate.allowed) return NextResponse.json({ error: "Too many sign-up attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(emailRate.retryAfterSeconds) } })

    const file = formData?.get("profileImage")
    let profileImage = ""
    if (file instanceof File) {
      try {
        profileImage = (await saveSiteImage(file)).url
      } catch (error) {
        if (error instanceof SiteImageValidationError) return NextResponse.json({ error: error.message }, { status: 400 })
        throw error
      }
    }
    let user: Awaited<ReturnType<typeof createUser>>
    try {
      user = await createUser({ name, email, password, phoneNumber, profileImage: profileImage || undefined })
    } catch (error) {
      if (profileImage) await deleteSiteImage(siteImageFilename(profileImage) ?? "")
      throw error
    }
    return NextResponse.json({
      success: true,
      pendingApproval: false,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    })
  } catch (error) {
    if (error instanceof Error && error.message === "An account with this email already exists.") {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to create your account." },
      { status: 500 },
    )
  }
}
