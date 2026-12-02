import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { deleteSiteImage, saveSiteImage, SiteImageValidationError, siteImageFilename } from "@/lib/site-image-store"
import { prisma } from "@/lib/prisma"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to update your profile picture." }, { status: 401 })
  if (requestBodyTooLarge(request, 5 * 1024 * 1024 + 64 * 1024)) return NextResponse.json({ error: "Profile images must be 5 MB or smaller." }, { status: 413 })
  const formData = await request.formData()
  const file = formData.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 })

  let uploaded: { url: string; filename: string }
  try {
    uploaded = await saveSiteImage(file)
  } catch (error) {
    if (error instanceof SiteImageValidationError) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }

  let previousProfileImage: string | null
  try {
    const account = await prisma.user.findUnique({ where: { id: user.id }, select: { profileImage: true } })
    if (!account) throw new Error("Account not found.")
    previousProfileImage = account.profileImage
    await prisma.user.update({ where: { id: user.id }, data: { profileImage: uploaded.url } })
  } catch (error) {
    await deleteSiteImage(uploaded.filename)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Profile picture could not be saved." }, { status: 500 })
  }
  const previousFilename = previousProfileImage ? siteImageFilename(previousProfileImage) : undefined
  if (previousFilename) await deleteSiteImage(previousFilename)
  return NextResponse.json({ profileImage: uploaded.url })
}

export async function DELETE() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to update your profile picture." }, { status: 401 })
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { profileImage: true } })
  if (!account) return NextResponse.json({ error: "Account not found." }, { status: 404 })
  await prisma.user.update({ where: { id: user.id }, data: { profileImage: null } })
  const previousFilename = account.profileImage ? siteImageFilename(account.profileImage) : undefined
  if (previousFilename) await deleteSiteImage(previousFilename)
  return NextResponse.json({ success: true })
}
