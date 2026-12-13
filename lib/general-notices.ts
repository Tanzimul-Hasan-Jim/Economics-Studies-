import { z } from "zod"

export const MAX_NOTICE_PAGE_SIZE = 50
export const MAX_NOTICE_ASSET_BYTES = 4 * 1024 * 1024

const externalUrl = z.string().trim().url().max(2048).refine((value) => {
  try {
    const url = new URL(value)
    return url.protocol === "https:" && !url.username && !url.password &&
      !["localhost", "127.0.0.1", "::1"].includes(url.hostname.toLowerCase())
  } catch {
    return false
  }
}, "Enter a public HTTPS link.")

export const noticeExternalLinkSchema = z.object({
  labelEn: z.string().trim().max(100).default(""),
  labelBn: z.string().trim().max(100).default(""),
  url: externalUrl,
}).strict().refine((value) => Boolean(value.labelEn || value.labelBn), "Enter a link label in English or Bengali.")

const attachmentSchema = z.object({
  kind: z.enum(["IMAGE", "PDF"]),
  url: z.string().trim().max(500).regex(/^\/api\/general-notice-assets\/[0-9a-f-]{36}\.(?:jpg|png|webp|pdf)$/i),
  nameEn: z.string().trim().min(1).max(160),
  nameBn: z.string().trim().max(160).default(""),
}).strict()

export const generalNoticeInputSchema = z.object({
  categorySlug: z.string().trim().min(1).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  titleEn: z.string().trim().max(200).default(""),
  titleBn: z.string().trim().max(200).default(""),
  summaryEn: z.string().trim().max(320).default(""),
  summaryBn: z.string().trim().max(320).default(""),
  bodyEn: z.string().trim().max(20_000).default(""),
  bodyBn: z.string().trim().max(20_000).default(""),
  externalLinks: z.array(noticeExternalLinkSchema).max(8).default([]),
  attachments: z.array(attachmentSchema).max(6).default([]),
  isPinned: z.boolean().default(false),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  scheduledAt: z.string().datetime({ offset: true }).nullable().default(null),
  expiresAt: z.string().datetime({ offset: true }).nullable().default(null),
}).strict().superRefine((value, context) => {
  if (!(value.titleEn || value.titleBn)) context.addIssue({ code: "custom", path: ["titleEn"], message: "Enter a title in English or Bengali." })
  if (!(value.summaryEn || value.summaryBn)) context.addIssue({ code: "custom", path: ["summaryEn"], message: "Enter a short description in English or Bengali." })
  if (!(value.bodyEn || value.bodyBn)) context.addIssue({ code: "custom", path: ["bodyEn"], message: "Enter the notice details in English or Bengali." })
  if (value.status === "PUBLISHED" && value.scheduledAt && value.expiresAt && Date.parse(value.expiresAt) <= Date.parse(value.scheduledAt)) {
    context.addIssue({ code: "custom", path: ["expiresAt"], message: "Expiry must be later than the scheduled publication time." })
  }
  if (value.status === "PUBLISHED" && value.expiresAt &&
    (!value.scheduledAt || Date.parse(value.scheduledAt) <= Date.now()) &&
    Date.parse(value.expiresAt) <= Date.now()) {
    context.addIssue({ code: "custom", path: ["expiresAt"], message: "Choose a future expiry date before publishing." })
  }
})

export const noticeCategoryInputSchema = z.object({
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  nameEn: z.string().trim().min(1).max(80),
  nameBn: z.string().trim().min(1).max(80),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(500),
}).strict()

export const noticeBoardSettingsSchema = z.object({
  enabled: z.boolean(),
  initialCount: z.number().int().min(1).max(20),
  newIndicatorDays: z.number().int().min(1).max(30),
}).strict()

export const noticeUploadIntentSchema = z.object({
  name: z.string().trim().min(1).max(255),
  type: z.enum(["image/jpeg", "image/png", "image/webp", "application/pdf"]),
  size: z.number().int().min(1).max(MAX_NOTICE_ASSET_BYTES),
}).strict()

export function publicNoticeOrder<T extends { isPinned: boolean; publishedAt: Date | string | null; createdAt: Date | string }>(items: T[]) {
  return [...items].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) ||
    Date.parse(String(b.publishedAt ?? b.createdAt)) - Date.parse(String(a.publishedAt ?? a.createdAt)))
}

export function isNoticeNew(publishedAt: Date | string | null, now: Date, durationDays: number) {
  if (!publishedAt || !Number.isFinite(durationDays) || durationDays < 1) return false
  const time = new Date(publishedAt).getTime()
  return Number.isFinite(time) && time <= now.getTime() && time >= now.getTime() - durationDays * 86_400_000
}

export function createNoticeSlug(title: string, suffix: string) {
  const base = title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 135)
  return `${base || "notice"}-${suffix.toLowerCase().replace(/[^a-f0-9]/g, "").slice(0, 12)}`
}

export function publicNoticeWhere(now: Date, query = "", categorySlug = "") {
  const term = query.trim().slice(0, 100)
  return {
    status: "PUBLISHED" as const,
    ...(categorySlug ? { categorySlug } : {}),
    category: { is: { isActive: true } },
    AND: [
      { OR: [{ scheduledAt: null }, { scheduledAt: { lte: now } }] },
      { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      ...(term ? [{ OR: [
        { titleEn: { contains: term, mode: "insensitive" as const } },
        { titleBn: { contains: term, mode: "insensitive" as const } },
        { summaryEn: { contains: term, mode: "insensitive" as const } },
        { summaryBn: { contains: term, mode: "insensitive" as const } },
        { bodyEn: { contains: term, mode: "insensitive" as const } },
        { bodyBn: { contains: term, mode: "insensitive" as const } },
      ] }] : []),
    ],
  }
}

export function validateNoticeAssetSignature(bytes: Buffer, mimeType: string) {
  if (mimeType === "application/pdf") return bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-"
  if (mimeType === "image/jpeg") return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (mimeType === "image/png") return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (mimeType === "image/webp") return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"
  return false
}
