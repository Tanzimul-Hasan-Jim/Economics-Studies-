import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser, readUsers, createUser } from "@/lib/auth"
import { omitKeys } from "@/lib/utils"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { deleteSiteImage, saveSiteImage, SiteImageValidationError, siteImageFilename } from "@/lib/site-image-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const current = await getCurrentUser()
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (current.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const users = await readUsers()
  return NextResponse.json(users.filter((user) => user.role === "STUDENT").map((user) => ({
    ...omitKeys(user, ["passwordHash", "accountStatus"]),
    accountStatus: user.accountStatus ?? "APPROVED",
  })))
}

export async function POST(request: Request) {
  const current = await getCurrentUser()
  if (!current) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (current.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, 5 * 1024 * 1024 + 64 * 1024)) return NextResponse.json({ error: "Profile image must be 5 MB or smaller." }, { status: 413 })
  const isMultipart = request.headers.get("content-type")?.includes("multipart/form-data") ?? false
  const formData = isMultipart ? await request.formData() : null
  const body = formData
    ? { name: formData.get("name"), email: formData.get("email"), phoneNumber: formData.get("phoneNumber"), password: formData.get("password") }
    : await request.json()
  const parsed = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email(),
    phoneNumber: z.string().trim().min(7, "Enter a valid mobile number.").max(24).regex(/^[+0-9()\s-]+$/, "Enter a valid mobile number.").refine((value) => { const digits = value.replace(/\D/g, "").length; return digits >= 7 && digits <= 20 }, "Enter a valid mobile number."),
    password: z.string().min(12).max(200),
  }).safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid student details.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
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
  try {
    return NextResponse.json(await createUser({ ...parsed.data, role: "STUDENT", accountStatus: "APPROVED", profileImage: profileImage || undefined }), { status: 201 })
  } catch (error) {
    if (profileImage) await deleteSiteImage(siteImageFilename(profileImage) ?? "")
    if (error instanceof Error && error.message === "An account with this email already exists.") {
      return NextResponse.json({ error: error.message }, { status: 409 })
    }
    throw error
  }
}
