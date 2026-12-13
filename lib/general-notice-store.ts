import "server-only"

import { unstable_cache, revalidateTag } from "next/cache"

import { MAX_NOTICE_PAGE_SIZE, publicNoticeWhere } from "@/lib/general-notices"
import { prisma } from "@/lib/prisma"

export const GENERAL_NOTICE_CACHE_TAG = "general-notices"
export const DEFAULT_NOTICE_BOARD_SETTINGS = { id: 1, enabled: true, initialCount: 4, newIndicatorDays: 7 }

export function getNoticeBoardSettings() {
  return unstable_cache(async () => {
    return await prisma.generalNoticeBoardSettings.findUnique({ where: { id: 1 } }) ?? DEFAULT_NOTICE_BOARD_SETTINGS
  }, ["general-notice-board-settings"], { revalidate: 30, tags: [GENERAL_NOTICE_CACHE_TAG] })()
}

export function getPublicNoticeCategories() {
  return unstable_cache(async () => prisma.generalNoticeCategory.findMany({ where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }], select: { slug: true, nameEn: true, nameBn: true } }), ["public-general-notice-categories"], { revalidate: 300, tags: [GENERAL_NOTICE_CACHE_TAG] })()
}

export function getPublicNotices(options: { query?: string; categorySlug?: string; skip?: number; take?: number }) {
  const query = options.query?.trim().slice(0, 100) ?? ""
  const categorySlug = options.categorySlug?.trim().slice(0, 80) ?? ""
  const skip = Math.max(0, Math.min(100_000, Math.floor(options.skip ?? 0)))
  const take = Math.max(1, Math.min(MAX_NOTICE_PAGE_SIZE, Math.floor(options.take ?? 12)))
  return unstable_cache(async () => {
    const settings = await prisma.generalNoticeBoardSettings.findUnique({ where: { id: 1 } }) ?? DEFAULT_NOTICE_BOARD_SETTINGS
    if (!settings.enabled) return { items: [], total: 0, settings }
    const where = publicNoticeWhere(new Date(), query, categorySlug)
    const [items, total] = await Promise.all([
      prisma.generalNotice.findMany({
        where,
        select: {
          id: true, slug: true, categorySlug: true, titleEn: true, titleBn: true,
          summaryEn: true, summaryBn: true, isPinned: true, publishedAt: true, createdAt: true,
          category: { select: { slug: true, nameEn: true, nameBn: true } },
          attachments: { select: { id: true, kind: true, url: true, nameEn: true, nameBn: true, sortOrder: true }, orderBy: { sortOrder: "asc" } },
        },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
        skip,
        take,
      }),
      prisma.generalNotice.count({ where }),
    ])
    return { items, total, settings }
  }, ["public-general-notices", query, categorySlug, String(skip), String(take)], { revalidate: 30, tags: [GENERAL_NOTICE_CACHE_TAG] })()
}

export async function getHomeNoticeBoard() {
  const settings = await getNoticeBoardSettings()
  if (!settings.enabled) return null
  const page = await getPublicNotices({ take: settings.initialCount })
  if (!page.items.length) return null
  return { items: page.items, newIndicatorDays: page.settings.newIndicatorDays }
}

export function getPublicNoticeBySlug(slug: string) {
  const safeSlug = slug.trim().slice(0, 180)
  return unstable_cache(async () => {
    const settings = await prisma.generalNoticeBoardSettings.findUnique({ where: { id: 1 } }) ?? DEFAULT_NOTICE_BOARD_SETTINGS
    if (!settings.enabled) return null
    return prisma.generalNotice.findFirst({
      where: { slug: safeSlug, ...publicNoticeWhere(new Date()) },
      select: {
        slug: true, categorySlug: true, titleEn: true, titleBn: true,
        summaryEn: true, summaryBn: true, bodyEn: true, bodyBn: true,
        externalLinks: true, isPinned: true, publishedAt: true, createdAt: true, updatedAt: true,
        category: { select: { slug: true, nameEn: true, nameBn: true } },
        attachments: { select: { id: true, kind: true, url: true, nameEn: true, nameBn: true, sortOrder: true }, orderBy: { sortOrder: "asc" } },
      },
    })
  }, ["public-general-notice", safeSlug], { revalidate: 30, tags: [GENERAL_NOTICE_CACHE_TAG] })()
}

export function getPublicNoticeSitemapRows() {
  return unstable_cache(async () => {
    const now = new Date()
    const settings = await prisma.generalNoticeBoardSettings.findUnique({ where: { id: 1 } }) ?? DEFAULT_NOTICE_BOARD_SETTINGS
    if (!settings.enabled) return []
    return prisma.generalNotice.findMany({
      where: publicNoticeWhere(now),
      select: { slug: true, updatedAt: true, publishedAt: true },
      orderBy: [{ publishedAt: "desc" }],
      take: 5000,
    })
  }, ["public-general-notice-sitemap"], { revalidate: 300, tags: [GENERAL_NOTICE_CACHE_TAG] })()
}

export async function getAdminNoticePage(options: { query?: string; status?: string; page?: number; pageSize?: number }) {
  const query = options.query?.trim().slice(0, 100) ?? ""
  const status = options.status && ["DRAFT", "PUBLISHED", "ARCHIVED"].includes(options.status) ? options.status as "DRAFT" | "PUBLISHED" | "ARCHIVED" : undefined
  const pageSize = Math.max(1, Math.min(50, Math.floor(options.pageSize ?? 20)))
  const page = Math.max(1, Math.floor(options.page ?? 1))
  const where = {
    ...(status ? { status } : {}),
    ...(query ? { OR: [
      { titleEn: { contains: query, mode: "insensitive" as const } },
      { titleBn: { contains: query, mode: "insensitive" as const } },
    ] } : {}),
  }
  const [items, total, categories, settings] = await Promise.all([
    prisma.generalNotice.findMany({ where, include: { category: true, attachments: { orderBy: { sortOrder: "asc" } } }, orderBy: [{ updatedAt: "desc" }], skip: (page - 1) * pageSize, take: pageSize }),
    prisma.generalNotice.count({ where }),
    prisma.generalNoticeCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }] }),
    prisma.generalNoticeBoardSettings.findUnique({ where: { id: 1 } }),
  ])
  return { items, total, page, pageSize, categories, settings: settings ?? DEFAULT_NOTICE_BOARD_SETTINGS }
}

export async function getAdminNoticeCategories() {
  return prisma.generalNoticeCategory.findMany({ orderBy: [{ sortOrder: "asc" }, { nameEn: "asc" }] })
}

export function invalidateGeneralNotices() {
  revalidateTag(GENERAL_NOTICE_CACHE_TAG)
}
