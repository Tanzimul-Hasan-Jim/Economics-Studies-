import crypto from "crypto"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { deleteStoredObject, ObjectStorageConfigError, putStoredObject } from "@/lib/object-storage"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"
import { prisma } from "@/lib/prisma"
import { MAX_SITE_IMAGE_BYTES, validateRasterImage } from "@/lib/media-validation"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to upload site images." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, MAX_SITE_IMAGE_BYTES + 64 * 1024)) return NextResponse.json({ error: "Site images must be 5 MB or smaller." }, { status: 413 })

  const formData = await request.formData()
  const purpose = formData.get("purpose")
  if (purpose !== "logo" && purpose !== "profile" && purpose !== "showcase" && purpose !== "public-profile" && purpose !== "book-cover" && purpose !== "course-thumbnail" && purpose !== "social-share") return NextResponse.json({ error: "Choose a logo, profile, showcase, social preview, book cover, or course thumbnail image upload." }, { status: 400 })
  const file = formData.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 })
  if (file.size < 1 || file.size > MAX_SITE_IMAGE_BYTES) return NextResponse.json({ error: "Images must be between 1 byte and 5 MB." }, { status: 400 })

  const bytes = Buffer.from(await file.arrayBuffer())
  const validation = validateRasterImage(bytes, file.type)
  if (!validation.ok) {
    const error = validation.reason === "unsupported_type" ? "Upload a JPG, PNG, or WebP image."
      : validation.reason === "dimensions_too_large" ? "Image dimensions must be 16,384 pixels or smaller and no more than 20 megapixels."
        : "The selected file does not contain a valid image with supported dimensions."
    return NextResponse.json({ error }, { status: 400 })
  }
  const filename = `${crypto.randomUUID()}${validation.extension}`
  const storageKey = `site-images/${filename}`
  try {
    await putStoredObject(storageKey, bytes, file.type)
  } catch (error) {
    if (error instanceof ObjectStorageConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error("[admin/site-images] Failed to upload site image:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not store the uploaded image." }, { status: 500 })
  }
  const url = `/api/site-images/${filename}`
  let previousImage: string | null = null
  let missingAccount = false

  try {
    await registerStoredAsset({ storageKey, originalName: file.name, mimeType: file.type, sizeBytes: file.size, purpose: purpose === "logo" ? "site-logo" : purpose === "showcase" ? "hero-showcase" : purpose === "social-share" ? "social-share" : purpose === "book-cover" ? "book-cover" : purpose === "course-thumbnail" ? "course-thumbnail" : "profile-image" })
    if (purpose === "profile") {
      const account = await prisma.user.findUnique({ where: { id: user.id }, select: { profileImage: true } })
      if (!account) {
        missingAccount = true
        throw new Error("Administrator account not found.")
      }
      previousImage = account.profileImage
      await prisma.user.update({ where: { id: user.id }, data: { profileImage: url } })
    }
  } catch (error) {
    await deleteStoredObject(storageKey)
    await removeStoredAsset(storageKey)
    if (missingAccount) return NextResponse.json({ error: "Administrator account not found." }, { status: 404 })
    throw error
  }

  const previousFilename = previousImage?.split("/").at(-1)
  if (previousFilename && /^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(previousFilename)) {
    const previousStorageKey = `site-images/${previousFilename}`
    await deleteStoredObject(previousStorageKey)
    await removeStoredAsset(previousStorageKey)
  }

  return NextResponse.json({ url, name: file.name, purpose }, { status: 201 })
}

export async function DELETE() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage your profile image." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const account = await prisma.user.findUnique({ where: { id: user.id }, select: { profileImage: true } })
  if (!account) return NextResponse.json({ error: "Administrator account not found." }, { status: 404 })
  await prisma.user.update({ where: { id: user.id }, data: { profileImage: null } })
  const filename = account.profileImage?.split("/").at(-1)
  if (filename && /^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(filename)) {
    const storageKey = `site-images/${filename}`
    await deleteStoredObject(storageKey)
    await removeStoredAsset(storageKey)
  }
  return NextResponse.json({ success: true })
}
