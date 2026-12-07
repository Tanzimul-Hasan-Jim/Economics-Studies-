import crypto from "crypto"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { deleteStoredObject, ObjectStorageConfigError, putStoredObject } from "@/lib/object-storage"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"

const imageTypes = new Map([
  ["image/jpeg", { extension: ".jpg", signature: (bytes: Buffer) => bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff }],
  ["image/png", { extension: ".png", signature: (bytes: Buffer) => bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ["image/webp", { extension: ".webp", signature: (bytes: Buffer) => bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" }],
])
const maxFileSize = 5 * 1024 * 1024

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to upload site images." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, maxFileSize + 64 * 1024)) return NextResponse.json({ error: "Site images must be 5 MB or smaller." }, { status: 413 })

  const formData = await request.formData()
  const purpose = formData.get("purpose")
  if (purpose !== "logo" && purpose !== "profile" && purpose !== "showcase" && purpose !== "book-cover") return NextResponse.json({ error: "Choose a logo, profile, showcase, or book cover image upload." }, { status: 400 })
  const file = formData.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 })
  const type = imageTypes.get(file.type)
  if (!type) return NextResponse.json({ error: "Upload a JPG, PNG, or WebP image." }, { status: 400 })
  if (file.size < 1 || file.size > maxFileSize) return NextResponse.json({ error: "Images must be between 1 byte and 5 MB." }, { status: 400 })

  const bytes = Buffer.from(await file.arrayBuffer())
  if (!type.signature(bytes)) return NextResponse.json({ error: "The selected file does not contain a valid image." }, { status: 400 })
  const filename = `${crypto.randomUUID()}${type.extension}`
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
    await registerStoredAsset({ storageKey, originalName: file.name, mimeType: file.type, sizeBytes: file.size, purpose: purpose === "logo" ? "site-logo" : purpose === "showcase" ? "hero-showcase" : purpose === "book-cover" ? "book-cover" : "profile-image" })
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
