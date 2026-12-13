import crypto from "node:crypto"
import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { deleteStoredObject, ObjectStorageConfigError, putStoredObject } from "@/lib/object-storage"
import { MAX_NOTICE_ASSET_BYTES, validateNoticeAssetSignature } from "@/lib/general-notices"
import { requestBodyTooLarge } from "@/lib/request-guards"
import { registerStoredAsset, removeStoredAsset } from "@/lib/stored-assets"

export const runtime = "nodejs"

const extensions: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "application/pdf": ".pdf" }

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to upload notice files." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  if (requestBodyTooLarge(request, MAX_NOTICE_ASSET_BYTES + 64 * 1024)) return NextResponse.json({ error: "Notice files must be 4 MB or smaller." }, { status: 413 })
  const form = await request.formData()
  const file = form.get("file")
  if (!(file instanceof File) || file.size < 1 || file.size > MAX_NOTICE_ASSET_BYTES || !extensions[file.type]) return NextResponse.json({ error: "Choose a JPG, PNG, WebP image, or PDF file up to 4 MB." }, { status: 400 })
  const bytes = Buffer.from(await file.arrayBuffer())
  if (!validateNoticeAssetSignature(bytes, file.type)) return NextResponse.json({ error: "The file contents do not match the selected image or PDF format." }, { status: 400 })
  const filename = `${crypto.randomUUID()}${extensions[file.type]}`
  const storageKey = `general-notices/${filename}`
  try {
    await putStoredObject(storageKey, bytes, file.type)
    await registerStoredAsset({ storageKey, originalName: file.name, mimeType: file.type, sizeBytes: file.size, purpose: "general-notice-pending" })
    const kind = file.type === "application/pdf" ? "PDF" : "IMAGE"
    return NextResponse.json({ url: `/api/general-notice-assets/${filename}`, kind, name: file.name }, { status: 201, headers: { "Cache-Control": "private, no-store" } })
  } catch (error) {
    await deleteStoredObject(storageKey).catch(() => undefined)
    await removeStoredAsset(storageKey).catch(() => undefined)
    if (error instanceof ObjectStorageConfigError) return NextResponse.json({ error: error.message }, { status: 503 })
    console.error("[admin/general-notice-assets] Upload failed:", error)
    return NextResponse.json({ error: "The notice file could not be stored. Check object storage configuration and try again." }, { status: 500 })
  }
}
