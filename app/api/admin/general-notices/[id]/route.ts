import { Prisma } from "@prisma/client"
import { after, NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { generalNoticeInputSchema } from "@/lib/general-notices"
import { invalidateGeneralNotices } from "@/lib/general-notice-store"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { deleteStoredObject } from "@/lib/object-storage"
import { prisma } from "@/lib/prisma"
import { removeStoredAsset } from "@/lib/stored-assets"
import { submitIndexNowUrls } from "@/lib/indexnow"

export const dynamic = "force-dynamic"

async function admin() {
  const user = await getCurrentUser()
  if (!user) return { error: NextResponse.json({ error: "Sign in to manage the notice board." }, { status: 401 }) }
  if (user.role !== "ADMIN") return { error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) }
  return { user }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await admin()
  if (auth.error) return auth.error
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Notice not found." }, { status: 404 })
  const body = await readBoundedJson(request, 40 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = generalNoticeInputSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the notice fields.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  const input = parsed.data
  const [existing, category] = await Promise.all([
    prisma.generalNotice.findUnique({ where: { id }, include: { attachments: true } }),
    prisma.generalNoticeCategory.findUnique({ where: { slug: input.categorySlug } }),
  ])
  if (!existing) return NextResponse.json({ error: "Notice not found." }, { status: 404 })
  if (!category?.isActive) return NextResponse.json({ error: "Choose an active notice category." }, { status: 400 })
  const filenames = input.attachments.map((attachment) => attachment.url.split("/").at(-1)!)
  const assets = filenames.length ? await prisma.storedAsset.findMany({ where: { storageKey: { in: filenames.map((name) => `general-notices/${name}`) }, purpose: { in: ["general-notice-pending", "general-notice-attachment"] } }, select: { storageKey: true, sizeBytes: true, mimeType: true } }) : []
  if (assets.length !== filenames.length) return NextResponse.json({ error: "One or more notice files are not valid uploads. Upload them again." }, { status: 400 })
  if (input.attachments.some((attachment) => { const asset = assets.find((item) => item.storageKey.endsWith(attachment.url.split("/").at(-1)!)); return !asset || (attachment.kind === "PDF" ? asset.mimeType !== "application/pdf" : !asset.mimeType.startsWith("image/")) })) return NextResponse.json({ error: "The attachment type does not match the uploaded file." }, { status: 400 })
  const now = new Date()
  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null
  const publishedAt = input.status !== "PUBLISHED" ? null
    : scheduledAt && scheduledAt > now ? scheduledAt
      : existing.status === "PUBLISHED" && !existing.scheduledAt ? existing.publishedAt
        : now
  try {
    await prisma.$transaction(async (tx) => {
      await tx.generalNotice.update({ where: { id }, data: {
        categorySlug: input.categorySlug,
        titleEn: input.titleEn || input.titleBn, titleBn: input.titleBn || null,
        summaryEn: input.summaryEn || input.summaryBn, summaryBn: input.summaryBn || null,
        bodyEn: input.bodyEn || input.bodyBn, bodyBn: input.bodyBn || null,
        externalLinks: input.externalLinks as Prisma.InputJsonValue,
        isPinned: input.isPinned, status: input.status, scheduledAt, publishedAt,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      } })
      await tx.generalNoticeAttachment.deleteMany({ where: { noticeId: id } })
      if (input.attachments.length) await tx.generalNoticeAttachment.createMany({ data: input.attachments.map((attachment, index) => {
        const filename = attachment.url.split("/").at(-1)!
        const asset = assets.find((candidate) => candidate.storageKey === `general-notices/${filename}`)!
        return { noticeId: id, kind: attachment.kind, url: attachment.url, nameEn: attachment.nameEn || attachment.nameBn, nameBn: attachment.nameBn || null, storageKey: asset.storageKey, mimeType: asset.mimeType, sizeBytes: asset.sizeBytes, sortOrder: index }
      }) })
      if (assets.length) await tx.storedAsset.updateMany({ where: { storageKey: { in: assets.map((asset) => asset.storageKey) } }, data: { purpose: "general-notice-attachment" } })
    })
    await cleanOrphanedNoticeFiles(existing.attachments.map((attachment) => attachment.storageKey).filter((key): key is string => Boolean(key)), input.attachments.map((attachment) => `general-notices/${attachment.url.split("/").at(-1)}`))
    invalidateGeneralNotices()
    const visibleBefore = existing.status === "PUBLISHED" && (!existing.scheduledAt || existing.scheduledAt <= now) && (!existing.expiresAt || existing.expiresAt > now)
    const visibleAfter = input.status === "PUBLISHED" && (!scheduledAt || scheduledAt <= now) && (!input.expiresAt || new Date(input.expiresAt) > now)
    if (visibleBefore || visibleAfter) after(() => submitIndexNowUrls(["/notices", `/notices/${encodeURIComponent(existing.slug)}`]))
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return NextResponse.json({ error: "Notice not found." }, { status: 404 })
    throw error
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await admin()
  if (auth.error) return auth.error
  const { id } = await params
  const body = await readBoundedJson(request, 2048)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  if (!/^[0-9a-f-]{36}$/i.test(id) || typeof body.value !== "object" || body.value === null || (body.value as { action?: string }).action !== "archive") return NextResponse.json({ error: "Choose a valid archive action." }, { status: 400 })
  const existing = await prisma.generalNotice.findUnique({ where: { id }, select: { slug: true, status: true } })
  if (!existing) return NextResponse.json({ error: "Notice not found." }, { status: 404 })
  const result = await prisma.generalNotice.updateMany({ where: { id }, data: { status: "ARCHIVED", isPinned: false } })
  if (!result.count) return NextResponse.json({ error: "Notice not found." }, { status: 404 })
  invalidateGeneralNotices()
  if (existing.status === "PUBLISHED") after(() => submitIndexNowUrls(["/notices", `/notices/${encodeURIComponent(existing.slug)}`]))
  return NextResponse.json({ success: true })
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await admin()
  if (auth.error) return auth.error
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Notice not found." }, { status: 404 })
  const existing = await prisma.generalNotice.findUnique({ where: { id }, include: { attachments: true } })
  if (!existing) return NextResponse.json({ error: "Notice not found." }, { status: 404 })
  await prisma.generalNotice.delete({ where: { id } })
  await cleanOrphanedNoticeFiles(existing.attachments.map((attachment) => attachment.storageKey).filter((key): key is string => Boolean(key)))
  invalidateGeneralNotices()
  if (existing.status === "PUBLISHED") after(() => submitIndexNowUrls(["/notices", `/notices/${encodeURIComponent(existing.slug)}`]))
  return NextResponse.json({ success: true })
}

async function cleanOrphanedNoticeFiles(storageKeys: string[], stillUsed: string[] = []) {
  for (const storageKey of new Set(storageKeys)) {
    if (stillUsed.includes(storageKey)) continue
    const references = await prisma.generalNoticeAttachment.count({ where: { storageKey } })
    if (references) continue
    await deleteStoredObject(storageKey).catch((error) => console.error("Could not delete a detached notice asset:", error))
    await removeStoredAsset(storageKey).catch((error) => console.error("Could not remove detached notice asset metadata:", error))
  }
}
