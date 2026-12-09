import crypto from "crypto"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { createStoredUploadUrl, deleteStoredObject, ObjectStorageConfigError } from "@/lib/object-storage"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"
import { prisma } from "@/lib/prisma"
import { MAX_VIDEO_UPLOAD_SIZE, parseVideoUploadIntent } from "@/lib/video-upload-policy"

export const runtime = "nodejs"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to upload learning materials." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const body = await readBoundedJson(request, 16 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const intent = parseVideoUploadIntent(body.value)
  if (!intent) return NextResponse.json({ error: "Choose an MP4 or WebM video between 12 bytes and 50 MiB." }, { status: 400 })
  const { name, type, size, extension } = intent
  const filename = `${crypto.randomUUID()}${extension}`
  const storageKey = `uploads/pending/${filename}`
  try {
    const upload = await createStoredUploadUrl(storageKey, type, MAX_VIDEO_UPLOAD_SIZE)
    await registerStoredAsset({ storageKey, originalName: name, mimeType: type, sizeBytes: size, purpose: "pending-course-material" })
    return NextResponse.json({ filename, name, type, upload }, { status: 201 })
  } catch (error) {
    if (error instanceof ObjectStorageConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 })
    }
    await deleteStoredObject(storageKey).catch(() => undefined)
    await removeStoredAsset(storageKey).catch(() => undefined)
    console.error("[admin/upload] Failed to prepare signed upload:", error)
    return NextResponse.json({ error: "Could not prepare this file upload." }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage course notes." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const filename = new URL(request.url).searchParams.get("filename") ?? ""
  if (!/^[0-9a-f-]{36}\.(pdf|mp4|webm)$/i.test(filename)) return NextResponse.json({ error: "Choose a valid uploaded file." }, { status: 400 })
  const pendingStorageKey = `uploads/pending/${filename}`
  const storageKey = `uploads/${filename}`
  const asset = await prisma.storedAsset.findUnique({ where: { storageKey }, select: { purpose: true } })
  if (/\.(mp4|webm)$/i.test(filename)) {
    const pending = await prisma.storedAsset.findUnique({ where: { storageKey: pendingStorageKey }, select: { purpose: true } })
    if (pending?.purpose !== "pending-course-material") return NextResponse.json({ error: "This pending video upload was not found." }, { status: 404 })
    await deleteStoredObject(pendingStorageKey)
    await removeStoredAsset(pendingStorageKey)
    return NextResponse.json({ success: true })
  }
  if (asset?.purpose !== "course-material") return NextResponse.json({ error: "This course PDF was not found." }, { status: 404 })
  await deleteStoredObject(storageKey)
  await removeStoredAsset(storageKey)
  return NextResponse.json({ success: true })
}
