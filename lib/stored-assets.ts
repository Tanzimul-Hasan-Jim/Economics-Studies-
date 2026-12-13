import crypto from "node:crypto"
import { prisma } from "@/lib/prisma"
import { deleteStoredObject, listStoredObjects } from "@/lib/object-storage"
import { getCourses } from "@/lib/course-store"

export async function registerStoredAsset(input: { id?: string; storageKey: string; originalName: string; mimeType: string; sizeBytes: number; purpose: string }) {
  await prisma.storedAsset.upsert({ where: { storageKey: input.storageKey }, create: {
    id: input.id && /^[0-9a-f-]{36}$/i.test(input.id) ? input.id : crypto.randomUUID(),
    storageKey: input.storageKey, originalName: input.originalName.slice(0, 255), mimeType: input.mimeType.slice(0, 120),
    sizeBytes: input.sizeBytes, purpose: input.purpose.slice(0, 40),
  }, update: { originalName: input.originalName.slice(0, 255), mimeType: input.mimeType.slice(0, 120), sizeBytes: input.sizeBytes, purpose: input.purpose.slice(0, 40) } })
}

export async function removeStoredAsset(storageKey: string) {
  await prisma.storedAsset.deleteMany({ where: { storageKey } })
}

export async function deleteExpiredPendingCourseUploads(now = new Date()) {
  const expiredBefore = new Date(now.getTime() - 24 * 60 * 60_000)
  const pendingNoticeAssets = await prisma.storedAsset.findMany({
    where: { purpose: "general-notice-pending", uploadedAt: { lt: expiredBefore } },
    select: { id: true, storageKey: true },
    take: 100,
    orderBy: { uploadedAt: "asc" },
  })
  let deleted = 0
  for (const asset of pendingNoticeAssets) {
    try {
      await deleteStoredObject(asset.storageKey)
      const result = await prisma.storedAsset.deleteMany({ where: { id: asset.id, purpose: "general-notice-pending" } })
      deleted += result.count
    } catch (error) {
      console.error("[admin/general-notices] Could not clean up an uncommitted notice file:", error)
    }
  }
  const pending = await prisma.storedAsset.findMany({
    where: { purpose: "pending-course-material", uploadedAt: { lt: expiredBefore } },
    select: { id: true, storageKey: true },
    take: 100,
    orderBy: { uploadedAt: "asc" },
  })
  for (const asset of pending) {
    try {
      await deleteStoredObject(asset.storageKey)
      const result = await prisma.storedAsset.deleteMany({ where: { id: asset.id, purpose: "pending-course-material" } })
      deleted += result.count
    } catch (error) {
      console.error("[admin/upload] Could not clean up an expired pending upload:", error)
    }
  }

  const staleVideoAssets = await prisma.storedAsset.findMany({
    where: { purpose: "course-material", mimeType: { in: ["video/mp4", "video/webm"] }, uploadedAt: { lt: new Date(now.getTime() - 7 * 24 * 60 * 60_000) } },
    select: { id: true, storageKey: true },
    take: 100,
    orderBy: { uploadedAt: "asc" },
  })
  if (staleVideoAssets.length) {
    const courses = await getCourses()
    for (const asset of staleVideoAssets) {
      const filename = asset.storageKey.split("/").at(-1)
      if (!filename) continue
      const materialUrl = `/api/materials/${filename}`
      const attached = courses.some((course) => course.content?.some((week) => week.lessons.some((lesson) => {
        if (lesson.videoUrl === materialUrl || lesson.materials?.some((material) => material.url === materialUrl)) return true
        return lesson.submodules?.some((submodule) => submodule.videoUrl === materialUrl || submodule.materials?.some((material) => material.url === materialUrl)) ?? false
      })))
      if (attached) continue
      try {
        await deleteStoredObject(asset.storageKey)
        const result = await prisma.storedAsset.deleteMany({ where: { id: asset.id, purpose: "course-material" } })
        deleted += result.count
      } catch (error) {
        console.error("[admin/upload] Could not clean up an unattached course video:", error)
      }
    }
  }

  // The 2-minute presigned POST can be replayed while it is valid. Finalized
  // videos are copied to a different key, so any replayed temporary object is
  // harmless and can be removed after its pending row has aged out.
  try {
    const tracked = new Set((await prisma.storedAsset.findMany({
      where: { purpose: "pending-course-material" },
      select: { storageKey: true },
    })).map((asset) => asset.storageKey))
    const objects = await listStoredObjects("uploads/pending/")
    for (const object of objects) {
      if (object.lastModified >= expiredBefore || tracked.has(object.key)) continue
      try {
        await deleteStoredObject(object.key)
        deleted++
      } catch (error) {
        console.error("[admin/upload] Could not remove an orphaned temporary upload:", error)
      }
    }
  } catch (error) {
    console.error("[admin/upload] Could not list orphaned temporary uploads:", error)
  }
  return deleted
}
