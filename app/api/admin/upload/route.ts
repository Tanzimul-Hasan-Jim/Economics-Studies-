import crypto from "crypto"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { deleteStoredObject, ObjectStorageConfigError, putStoredObject } from "@/lib/object-storage"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"

const allowedTypes = new Map([
  ["application/pdf", { extension: ".pdf", mimeType: "application/pdf" }],
  ["video/mp4", { extension: ".mp4", mimeType: "video/mp4" }],
  ["video/webm", { extension: ".webm", mimeType: "video/webm" }],
  ["image/jpeg", { extension: ".jpg", mimeType: "image/jpeg" }],
  ["image/jpg", { extension: ".jpg", mimeType: "image/jpeg" }],
  ["image/png", { extension: ".png", mimeType: "image/png" }],
  ["image/webp", { extension: ".webp", mimeType: "image/webp" }],
  ["text/plain", { extension: ".txt", mimeType: "text/plain" }],
  ["application/msword", { extension: ".doc", mimeType: "application/msword" }],
  ["application/vnd.openxmlformats-officedocument.wordprocessingml.document", { extension: ".docx", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }],
])
const maxFileSize = 50 * 1024 * 1024

function hasPdfSignature(data: Buffer) {
  return data.subarray(0, 1024).includes(Buffer.from("%PDF-"))
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to upload learning materials." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, maxFileSize + 256 * 1024)) return NextResponse.json({ error: "Upload is larger than the 50 MB limit." }, { status: 413 })

  let formData: FormData
  try {
    formData = await request.formData()
  } catch {
    return NextResponse.json({ error: "Invalid upload request. Please try again with a smaller file." }, { status: 400 })
  }

  const file = formData.get("file")
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 })
  if (file.size === 0 || file.size > maxFileSize) return NextResponse.json({ error: "Files must be between 1 byte and 50 MB." }, { status: 400 })
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name)
  const resolvedType = isPdf ? { extension: ".pdf", mimeType: "application/pdf" } : allowedTypes.get(file.type)
  if (!resolvedType) return NextResponse.json({ error: "Upload a PDF, video, image, text, or Word document." }, { status: 400 })
  const data = Buffer.from(await file.arrayBuffer())
  if (isPdf && !hasPdfSignature(data)) return NextResponse.json({ error: "The selected file is not a valid PDF." }, { status: 400 })
  const { extension, mimeType } = resolvedType

  const filename = `${crypto.randomUUID()}${extension}`
  const storageKey = `uploads/${filename}`
  try {
    await putStoredObject(storageKey, data, mimeType)
  } catch (error) {
    if (error instanceof ObjectStorageConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    console.error("[admin/upload] Failed to upload file to storage:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not upload this file to storage." }, { status: 500 })
  }

  try {
    await registerStoredAsset({ storageKey, originalName: file.name, mimeType, sizeBytes: file.size, purpose: "course-material" })
  } catch (error) {
    await deleteStoredObject(storageKey).catch(() => undefined)
    console.error("[admin/upload] Failed to register uploaded asset:", error)
    return NextResponse.json({ error: "File uploaded, but metadata could not be saved." }, { status: 500 })
  }
  return NextResponse.json({ name: file.name, url: `/api/materials/${filename}`, type: mimeType }, { status: 201 })
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage course notes." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const filename = new URL(request.url).searchParams.get("filename") ?? ""
  if (!/^[0-9a-f-]{36}\.pdf$/i.test(filename)) return NextResponse.json({ error: "Choose a valid uploaded PDF note." }, { status: 400 })
  const storageKey = `uploads/${filename}`
  const asset = await prisma.storedAsset.findUnique({ where: { storageKey }, select: { purpose: true } })
  if (asset?.purpose !== "course-material") return NextResponse.json({ error: "This course PDF was not found." }, { status: 404 })
  await deleteStoredObject(storageKey)
  await removeStoredAsset(storageKey)
  return NextResponse.json({ success: true })
}
