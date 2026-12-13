import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { getNoticeBoardSettings } from "@/lib/general-notice-store"
import { publicNoticeWhere } from "@/lib/general-notices"
import { readStoredObject } from "@/lib/object-storage"
import { prisma } from "@/lib/prisma"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params
  if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp|pdf)$/i.test(filename)) return NextResponse.json({ error: "Notice file not found." }, { status: 404 })
  const storageKey = `general-notices/${filename}`
  const asset = await prisma.storedAsset.findUnique({ where: { storageKey }, select: { mimeType: true, originalName: true, purpose: true } })
  if (!asset || !["general-notice-pending", "general-notice-attachment"].includes(asset.purpose)) return NextResponse.json({ error: "Notice file not found." }, { status: 404 })
  const user = await getCurrentUser()
  const isAdmin = user?.role === "ADMIN"
  let isPublic = false
  if (!isAdmin && asset.purpose === "general-notice-attachment") {
    const settings = await getNoticeBoardSettings()
    if (settings.enabled) {
      isPublic = Boolean(await prisma.generalNoticeAttachment.findFirst({
        where: { url: `/api/general-notice-assets/${filename}`, notice: { is: { AND: [
          publicNoticeWhere(new Date()),
          { category: { is: { isActive: true } } },
        ] } } },
        select: { id: true },
      }))
    }
  }
  if (!isAdmin && !isPublic) return NextResponse.json({ error: "Notice file not found." }, { status: 404 })
  const bytes = await readStoredObject(storageKey)
  if (!bytes) return NextResponse.json({ error: "Notice file not found." }, { status: 404 })
  const isPdf = asset.mimeType === "application/pdf"
  if (!isPdf && !["image/jpeg", "image/png", "image/webp"].includes(asset.mimeType)) return NextResponse.json({ error: "Notice file not found." }, { status: 404 })
  const encodedName = encodeURIComponent(asset.originalName.replace(/[\r\n]/g, "").slice(0, 160))
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": asset.mimeType,
    "Content-Length": String(bytes.byteLength),
    "Content-Disposition": isPdf ? `attachment; filename="notice.pdf"; filename*=UTF-8''${encodedName}` : "inline",
    "Cache-Control": isPublic ? "public, max-age=300, s-maxage=600, stale-while-revalidate=60" : "private, no-store",
    "X-Content-Type-Options": "nosniff",
    ...(isPdf ? { "Content-Security-Policy": "sandbox" } : {}),
  } })
}
