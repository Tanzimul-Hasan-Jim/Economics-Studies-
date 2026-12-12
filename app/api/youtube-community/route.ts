import { NextResponse } from "next/server"

import { getLandingPageSettings } from "@/lib/landing-page-store"

export const dynamic = "force-dynamic"

export async function GET() {
  const { youtubeCommunity } = await getLandingPageSettings()
  const channels = youtubeCommunity.channels.filter((channel) => channel.enabled).map(({ id, url, channelId, name, handle, description, avatarUrl, subscriberCount, videoCount, videos, lastSyncedAt }) => ({
    id, url, channelId, name, handle, description, avatarUrl, subscriberCount, videoCount, videos, lastSyncedAt,
  }))
  return NextResponse.json({ channels }, { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } })
}
