import { NextResponse } from "next/server"
import { unstable_cache } from "next/cache"

import { getLandingPageSettings } from "@/lib/landing-page-store"
import { YOUTUBE_CHANNEL_SYNC_INTERVAL_MS, type YoutubeChannel } from "@/lib/youtube-community"
import { syncYoutubeChannel } from "@/lib/youtube-sync"

export const dynamic = "force-dynamic"

const getCachedPublicChannel = unstable_cache(
  async (channel: YoutubeChannel, apiKey: string) => {
    try {
      return await syncYoutubeChannel(channel, apiKey || undefined)
    } catch (error) {
      console.warn("Automatic public YouTube sync failed; showing the last saved channel data.", error)
      return channel
    }
  },
  ["youtube-community-public-sync-v1"],
  { revalidate: YOUTUBE_CHANNEL_SYNC_INTERVAL_MS / 1000, tags: ["youtube-community-public-sync"] },
)

export async function GET() {
  const { youtubeCommunity } = await getLandingPageSettings()
  const apiKey = process.env.YOUTUBE_API_KEY?.trim() ?? ""
  const channels = await Promise.all(youtubeCommunity.channels.filter((channel) => channel.enabled).map(async (channel) => {
    const stale = !channel.lastSyncedAt || Date.now() - Date.parse(channel.lastSyncedAt) >= YOUTUBE_CHANNEL_SYNC_INTERVAL_MS
    return stale ? getCachedPublicChannel(channel, apiKey) : channel
  }))
  const visibleChannels = channels.map(({ id, url, channelId, name, handle, description, avatarUrl, subscriberCount, videoCount, videos, lastSyncedAt }) => ({
    id, url, channelId, name, handle, description, avatarUrl, subscriberCount, videoCount, videos, lastSyncedAt,
  }))
  return NextResponse.json({ channels: visibleChannels }, { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } })
}
