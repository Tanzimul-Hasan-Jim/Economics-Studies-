import { getLandingPageSettings, saveYoutubeCommunity } from "@/lib/landing-page-store"
import {
  YOUTUBE_CHANNEL_VIDEO_LIMIT,
  youtubeChannelIdentity,
  type YoutubeChannel,
} from "@/lib/youtube-community"
import { parseYoutubePublicFeed } from "@/lib/youtube-feed"
import { getYoutubeSyncPlan } from "@/lib/youtube-sync-policy"

type YouTubeResponse = {
  items?: Array<{
    id?: string
    snippet?: {
      title?: string
      description?: string
      customUrl?: string
      thumbnails?: Record<string, { url?: string }>
    }
    statistics?: { subscriberCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean }
  }>
}
type Fetcher = typeof fetch

export class YoutubeSyncError extends Error {
  readonly code: "missing_api_key" | "provider_unavailable" | "channel_not_found" | "no_channels"

  constructor(message: string, code: "missing_api_key" | "provider_unavailable" | "channel_not_found" | "no_channels") {
    super(message)
    this.name = "YoutubeSyncError"
    this.code = code
  }
}

async function fetchYouTubeJson<T>(url: URL, fetcher: Fetcher): Promise<T> {
  let response: Response
  try {
    response = await fetcher(url, { cache: "no-store", signal: AbortSignal.timeout(12_000) })
  } catch {
    throw new YoutubeSyncError("YouTube could not be reached. Try syncing again shortly.", "provider_unavailable")
  }
  if (!response.ok) {
    throw new YoutubeSyncError(response.status === 404 ? "The YouTube channel could not be found." : "YouTube data could not be loaded. Check the API key and quota, then try again.", response.status === 404 ? "channel_not_found" : "provider_unavailable")
  }
  try {
    return await response.json() as T
  } catch {
    throw new YoutubeSyncError("YouTube returned an unreadable response. Try syncing again.", "provider_unavailable")
  }
}

function parseNonNegativeCount(value?: string) {
  if (value === undefined || !/^\d+$/.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function firstThumbnail(thumbnails?: Record<string, { url?: string }>) {
  for (const key of ["high", "medium", "default"]) {
    const value = thumbnails?.[key]?.url
    if (value) return value
  }
  return null
}

function channelIdFor(channel: YoutubeChannel) {
  return channel.channelId ?? youtubeChannelIdentity(channel.url).channelId
}

export async function syncYoutubeChannelStatistics(channel: YoutubeChannel, apiKey: string | undefined, fetcher: Fetcher = fetch, now = new Date()): Promise<YoutubeChannel> {
  if (!apiKey) throw new YoutubeSyncError("Set YOUTUBE_API_KEY to retrieve channel statistics and profile details.", "missing_api_key")
  const identity = youtubeChannelIdentity(channel.url)
  const channelUrl = new URL("https://youtube.googleapis.com/youtube/v3/channels")
  channelUrl.searchParams.set("part", "snippet,statistics")
  channelUrl.searchParams.set("maxResults", "1")
  channelUrl.searchParams.set("key", apiKey)
  if (channel.channelId ?? identity.channelId) channelUrl.searchParams.set("id", channel.channelId ?? identity.channelId!)
  else channelUrl.searchParams.set("forHandle", identity.handle)

  const channels = await fetchYouTubeJson<YouTubeResponse>(channelUrl, fetcher)
  const found = channels.items?.[0]
  if (!found?.id || !/^UC[\w-]{22}$/.test(found.id)) throw new YoutubeSyncError("The YouTube channel could not be found.", "channel_not_found")
  const snippet = found.snippet
  const syncedAt = now.toISOString()
  return {
    ...channel,
    channelId: found.id,
    name: snippet?.title?.trim() || channel.name,
    handle: snippet?.customUrl?.startsWith("@") ? snippet.customUrl : channel.handle || identity.handle,
    description: snippet?.description?.trim().slice(0, 1000) ?? channel.description,
    avatarUrl: firstThumbnail(snippet?.thumbnails) ?? channel.avatarUrl,
    subscriberCount: found.statistics?.hiddenSubscriberCount ? null : parseNonNegativeCount(found.statistics?.subscriberCount),
    videoCount: parseNonNegativeCount(found.statistics?.videoCount),
    statsSyncedAt: syncedAt,
    lastSyncedAt: syncedAt,
  }
}

export async function syncYoutubeChannelVideos(channel: YoutubeChannel, fetcher: Fetcher = fetch, now = new Date()): Promise<YoutubeChannel> {
  const channelId = channelIdFor(channel)
  if (!channelId) throw new YoutubeSyncError("Configure a YouTube API key once to resolve this channel before syncing its videos.", "missing_api_key")
  const feedUrl = new URL("https://www.youtube.com/feeds/videos.xml")
  feedUrl.searchParams.set("channel_id", channelId)
  let response: Response
  try {
    response = await fetcher(feedUrl, { cache: "no-store", signal: AbortSignal.timeout(12_000) })
  } catch {
    throw new YoutubeSyncError("YouTube could not be reached. Try syncing again shortly.", "provider_unavailable")
  }
  if (!response.ok) throw new YoutubeSyncError("Public channel videos could not be loaded. Try syncing again.", "provider_unavailable")
  let feed: ReturnType<typeof parseYoutubePublicFeed>
  try { feed = parseYoutubePublicFeed(await response.text(), channelId, YOUTUBE_CHANNEL_VIDEO_LIMIT) }
  catch { throw new YoutubeSyncError("YouTube returned a different or invalid public channel feed.", "channel_not_found") }
  const syncedAt = now.toISOString()
  return {
    ...channel,
    channelId,
    name: feed.name || channel.name,
    videos: feed.videos,
    videosSyncedAt: syncedAt,
    lastSyncedAt: syncedAt,
  }
}

export async function syncYoutubeChannel(channel: YoutubeChannel, apiKey: string | undefined, fetcher: Fetcher = fetch): Promise<YoutubeChannel> {
  let current = channel
  if (apiKey) current = await syncYoutubeChannelStatistics(current, apiKey, fetcher)
  else if (!channelIdFor(channel)) throw new YoutubeSyncError("Set YOUTUBE_API_KEY once to resolve this channel before synchronization.", "missing_api_key")
  return syncYoutubeChannelVideos(current, fetcher)
}

export async function syncYoutubeCommunity(options: { force?: boolean; now?: Date; fetcher?: Fetcher } = {}) {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim()
  const settings = await getLandingPageSettings()
  const activeChannels = settings.youtubeCommunity.channels.filter((channel) => channel.enabled)
  if (!activeChannels.length) throw new YoutubeSyncError("Add and enable at least one YouTube channel before syncing.", "no_channels")

  const now = options.now ?? new Date()
  const failures: Array<{ channelId: string; reason: string }> = []
  const statsUnavailable: Array<{ channelId: string; reason: string }> = []
  const syncedById = new Map<string, YoutubeChannel>()
  let dueChannels = 0
  for (const original of activeChannels) {
    let current = original
    let successfulParts = 0
    const channelFailures: string[] = []
    const { statsDue, videosDue } = getYoutubeSyncPlan(original, now, options.force)
    if (!statsDue && !videosDue) continue
    dueChannels += 1

    if (statsDue && !apiKey) {
      statsUnavailable.push({ channelId: original.channelId ?? original.id, reason: "Configure YOUTUBE_API_KEY to retrieve verified subscriber and channel statistics." })
    } else if (statsDue) {
      try {
        current = await syncYoutubeChannelStatistics(current, apiKey, options.fetcher, now)
        successfulParts += 1
      } catch (error) {
        channelFailures.push(error instanceof YoutubeSyncError ? error.message : "Channel statistics could not be synchronized.")
      }
    }
    if (videosDue) {
      try {
        current = await syncYoutubeChannelVideos(current, options.fetcher, now)
        successfulParts += 1
      } catch (error) {
        channelFailures.push(error instanceof YoutubeSyncError ? error.message : "Channel videos could not be synchronized.")
      }
    }
    if (channelFailures.length) {
      failures.push({ channelId: original.channelId ?? original.id, reason: channelFailures.join(" ").slice(0, 240) })
    }
    const hasUnavailablePart = statsDue && !apiKey
    const lastSyncedAt = successfulParts ? now.toISOString() : original.lastSyncedAt
    if (successfulParts || channelFailures.length) {
      syncedById.set(original.id, {
        ...current,
        lastSyncedAt,
        lastSyncAttemptAt: now.toISOString(),
        lastSyncStatus: successfulParts === 0 ? "error" : (channelFailures.length || hasUnavailablePart ? "partial" : "success"),
        lastSyncError: channelFailures.length ? channelFailures.join(" ").slice(0, 240) : hasUnavailablePart ? "Configure YOUTUBE_API_KEY to retrieve verified subscriber and channel statistics." : null,
      })
    }
  }

  if (syncedById.size) {
    await saveYoutubeCommunity({
      ...settings.youtubeCommunity,
      channels: settings.youtubeCommunity.channels.map((channel) => syncedById.get(channel.id) ?? channel),
    })
  }
  return { synced: [...syncedById.values()].filter((channel) => channel.lastSyncStatus === "success").length, partial: [...syncedById.values()].filter((channel) => channel.lastSyncStatus === "partial").length, skipped: activeChannels.length - dueChannels, failed: failures, statsUnavailable }
}
