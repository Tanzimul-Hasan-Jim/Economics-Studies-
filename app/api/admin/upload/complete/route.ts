import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { deleteStoredObject, inspectStoredVideo, ObjectStorageConfigError, promoteStoredVideo } from "@/lib/object-storage"
import { isValidUploadedVideo, MAX_VIDEO_UPLOAD_SIZE } from "@/lib/video-upload-policy"
import { prisma } from "@/lib/prisma"
import { removeStoredAsset } from "@/lib/stored-assets"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const bodySchema = z.object({ filename: z.string().regex(/^[0-9a-f-]{36}\.(mp4|webm)$/i) }).strict()

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to finish uploading learning materials." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  const body = await readBoundedJson(request, 4096)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = bodySchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid pending video upload.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })

  const filename = parsed.data.filename
  const pendingStorageKey = `uploads/pending/${filename}`
  const storageKey = `uploads/${filename}`
  const asset = await prisma.storedAsset.findUnique({ where: { storageKey: pendingStorageKey } })
  if (!asset) {
    const completed = await prisma.storedAsset.findUnique({ where: { storageKey } })
    const completedType = filename.endsWith(".mp4") ? "video/mp4" : "video/webm"
    if (completed?.purpose === "course-material" && completed.mimeType === completedType) {
      return NextResponse.json({ name: completed.originalName, url: `/api/materials/${filename}`, type: completedType }, { status: 200 })
    }
    return NextResponse.json({ error: "This pending video upload was not found." }, { status: 404 })
  }
  if (asset.purpose !== "pending-course-material") return NextResponse.json({ error: "This pending video upload was not found." }, { status: 404 })
  if (Date.now() - asset.uploadedAt.getTime() > 10 * 60_000) {
    await deleteStoredObject(pendingStorageKey).catch(() => undefined)
    await removeStoredAsset(pendingStorageKey)
    return NextResponse.json({ error: "The upload link expired. Please start the upload again." }, { status: 410 })
  }

  try {
    const object = await inspectStoredVideo(pendingStorageKey)
    const extensionType = filename.endsWith(".mp4") ? "video/mp4" : "video/webm"
    if (asset.sizeBytes > MAX_VIDEO_UPLOAD_SIZE || asset.mimeType !== extensionType || !isValidUploadedVideo({ ...object, expectedSizeBytes: asset.sizeBytes, expectedContentType: extensionType })) {
      await deleteStoredObject(pendingStorageKey).catch(() => undefined)
      await removeStoredAsset(pendingStorageKey)
      return NextResponse.json({ error: "The uploaded object did not pass video type, content, or size validation." }, { status: 400 })
    }
    await promoteStoredVideo(pendingStorageKey, storageKey, extensionType)
    try {
      await prisma.storedAsset.update({ where: { storageKey: pendingStorageKey }, data: { storageKey, purpose: "course-material", sizeBytes: object.sizeBytes } })
    } catch (error) {
      await deleteStoredObject(storageKey).catch(() => undefined)
      throw error
    }
    await deleteStoredObject(pendingStorageKey).catch((error) => console.error("[admin/upload] Promoted video's temporary object could not be removed:", error))
    return NextResponse.json({ name: asset.originalName, url: `/api/materials/${filename}`, type: extensionType }, { status: 200 })
  } catch (error) {
    if (error instanceof ObjectStorageConfigError) return NextResponse.json({ error: error.message }, { status: 503 })
    console.error("[admin/upload] Could not verify uploaded video:", error)
    return NextResponse.json({ error: "The uploaded video could not be verified. Please retry or start a new upload." }, { status: 502 })
  }
}
