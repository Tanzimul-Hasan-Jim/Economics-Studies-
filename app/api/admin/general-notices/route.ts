import crypto from "node:crypto"
import { Prisma } from "@prisma/client"
import { after, NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { generalNoticeInputSchema } from "@/lib/general-notices"
import { getAdminNoticePage, invalidateGeneralNotices } from "@/lib/general-notice-store"
import { boundedJsonError, readBoundedJson } from "@/lib/request-guards"
import { prisma } from "@/lib/prisma"
import { submitIndexNowUrls } from "@/lib/indexnow"

export const dynamic = "force-dynamic"

async function admin() {
  const user = await getCurrentUser()
  if (!user) return { error: NextResponse.json({ error: "Sign in to manage the notice board." }, { status: 401 }) }
  if (user.role !== "ADMIN") return { error: NextResponse.json({ error: "Administrator access required." }, { status: 403 }) }
  return { user }
}

export async function GET(request: Request) {
  const auth = await admin()
  if (auth.error) return auth.error
  const url = new URL(request.url)
  const result = await getAdminNoticePage({ query: url.searchParams.get("q") ?? "", status: url.searchParams.get("status") ?? "", page: Number(url.searchParams.get("page") ?? 1), pageSize: 20 })
  return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } })
}

export async function POST(request: Request) {
  const auth = await admin()
  if (auth.error) return auth.error
  const body = await readBoundedJson(request, 40 * 1024)
  if (!body.ok) {
    const error = boundedJsonError(body)
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  const parsed = generalNoticeInputSchema.safeParse(body.value)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Check the notice fields.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })

  const input = parsed.data
  const category = await prisma.generalNoticeCategory.findUnique({ where: { slug: input.categorySlug } })
  if (!category?.isActive) return NextResponse.json({ error: "Choose an active notice category." }, { status: 400 })
  const assetNames = input.attachments.map((attachment) => attachment.url.split("/").at(-1)!)
  const assets = assetNames.length ? await prisma.storedAsset.findMany({ where: { storageKey: { in: assetNames.map((name) => `general-notices/${name}`) }, purpose: { in: ["general-notice-pending", "general-notice-attachment"] } }, select: { storageKey: true, mimeType: true, sizeBytes: true } }) : []
  if (assets.length !== assetNames.length) return NextResponse.json({ error: "One or more notice files are not valid uploads. Upload them again." }, { status: 400 })
  if (input.attachments.some((attachment) => { const asset = assets.find((item) => item.storageKey.endsWith(attachment.url.split("/").at(-1)!)); return !asset || (attachment.kind === "PDF" ? asset.mimeType !== "application/pdf" : !asset.mimeType.startsWith("image/")) })) return NextResponse.json({ error: "The attachment type does not match the uploaded file." }, { status: 400 })

  const id = crypto.randomUUID()
  const slug = `${input.titleEn || input.titleBn}`
  const suffix = crypto.randomUUID().replaceAll("-", "").slice(0, 10)
  const { createNoticeSlug } = await import("@/lib/general-notices")
  const scheduledAt = input.scheduledAt ? new Date(input.scheduledAt) : null
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null
  const now = new Date()
  const publishedAt = input.status === "PUBLISHED" ? (scheduledAt && scheduledAt > now ? scheduledAt : now) : null
  try {
    const notice = await prisma.$transaction(async (tx) => {
      const created = await tx.generalNotice.create({ data: {
        id, slug: createNoticeSlug(slug, suffix), categorySlug: input.categorySlug,
        titleEn: input.titleEn || input.titleBn, titleBn: input.titleBn || null,
        summaryEn: input.summaryEn || input.summaryBn, summaryBn: input.summaryBn || null,
        bodyEn: input.bodyEn || input.bodyBn, bodyBn: input.bodyBn || null,
        externalLinks: input.externalLinks as Prisma.InputJsonValue,
        isPinned: input.isPinned, status: input.status, scheduledAt, publishedAt, expiresAt, createdById: auth.user.id,
      } })
      if (input.attachments.length) await tx.generalNoticeAttachment.createMany({ data: input.attachments.map((attachment, index) => {
        const filename = attachment.url.split("/").at(-1)!
        const asset = assets.find((candidate) => candidate.storageKey === `general-notices/${filename}`)!
        return { noticeId: created.id, kind: attachment.kind, url: attachment.url, nameEn: attachment.nameEn || attachment.nameBn, nameBn: attachment.nameBn || null, storageKey: asset.storageKey, mimeType: asset.mimeType, sizeBytes: asset.sizeBytes, sortOrder: index }
      }) })
      if (assets.length) await tx.storedAsset.updateMany({ where: { storageKey: { in: assets.map((asset) => asset.storageKey) } }, data: { purpose: "general-notice-attachment" } })
      return created
    })
    invalidateGeneralNotices()
    if (notice.status === "PUBLISHED" && (!notice.scheduledAt || notice.scheduledAt <= now)) {
      after(() => submitIndexNowUrls(["/notices", `/notices/${encodeURIComponent(notice.slug)}`]))
    }
    return NextResponse.json({ notice }, { status: 201 })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "A notice with this URL already exists. Try saving again." }, { status: 409 })
    throw error
  }
}
