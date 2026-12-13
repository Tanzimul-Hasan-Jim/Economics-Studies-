import { NextResponse } from "next/server"

import { getPublicNoticeCategories, getPublicNotices } from "@/lib/general-notice-store"
import { MAX_NOTICE_PAGE_SIZE } from "@/lib/general-notices"

export const dynamic = "force-dynamic"

function integer(value: string | null, fallback: number, max: number) {
  if (!value || !/^\d+$/.test(value)) return fallback
  return Math.max(0, Math.min(max, Number(value)))
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const take = integer(url.searchParams.get("take"), 12, MAX_NOTICE_PAGE_SIZE) || 12
  const skip = integer(url.searchParams.get("skip"), 0, 100_000)
  const query = (url.searchParams.get("q") ?? "").trim().slice(0, 100)
  const categorySlug = (url.searchParams.get("category") ?? "").trim().slice(0, 80)
  const [page, categories] = await Promise.all([
    getPublicNotices({ query, categorySlug, take, skip }),
    getPublicNoticeCategories(),
  ])
  return NextResponse.json({ items: page.items, total: page.total, categories }, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } })
}
