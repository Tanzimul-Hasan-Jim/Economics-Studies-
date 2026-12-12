import { getLandingPageSettings, saveYoutubeCommunity } from "@/lib/landing-page-store"
import { YOUTUBE_CHANNEL_SYNC_INTERVAL_MS, YOUTUBE_CHANNEL_VIDEO_LIMIT, youtubeChannelIdentity, type YoutubeChannel, type YoutubeVideo } from "@/lib/youtube-community"
import { parseYoutubePublicFeed } from "@/lib/youtube-feed"

type YouTubeResponse = {
  items?: Array<{
    id?: string
    snippet?: {
      title?: string
      description?: string
      customUrl?: string
      thumbnails?: Record<string, { url?: string }>
      channelId?: string
      publishedAt?: string
    }
    statistics?: { subscriberCount?: string; videoCount?: string; hiddenSubscriberCount?: boolean }
    contentDetails?: { relatedPlaylists?: { uploads?: string } }
  }>
}

type UploadsResponse = {
  items?: Array<{
    snippet?: { title?: string; channelId?: string; thumbnails?: Record<string, { url?: string }> }
    contentDetails?: { videoId?: string; videoPublishedAt?: string }
  }>
}

type VideoPrivacyResponse = { items?: Array<{ id?: string; status?: { privacyStatus?: string } }> }
type Fetcher = typeof fetch

async function syncYoutubeChannelFromFeed(channel: YoutubeChannel, channelId: string, fetcher: Fetcher) {
  const feedUrl = new URL("https://www.youtube.com/feeds/videos.xml")
  feedUrl.searchParams.set("channel_id", channelId)
  let response: Response
  try {
    response = await fetcher(feedUrl, { cache: "no-store", signal: AbortSignal.timeout(12_000) })
  } catch {
    throw new YoutubeSyncError("YouTube could not be reached. Try syncing again shortly.", "provider_unavailable")
  }
  if (!response.ok) throw new YoutubeSyncError("Public channel videos could not be loaded. Try syncing again.", "provider_unavailable")
  const xml = await response.text()
  let feed: ReturnType<typeof parseYoutubePublicFeed>
  try { feed = parseYoutubePublicFeed(xml, channelId, YOUTUBE_CHANNEL_VIDEO_LIMIT) }
  catch { throw new YoutubeSyncError("YouTube returned a different or invalid public channel feed.", "channel_not_found") }

  return {
    ...channel,
    channelId,
    name: feed.name || channel.name,
    videos: feed.videos,
    lastSyncedAt: new Date().toISOString(),
  } satisfies YoutubeChannel
}

export class YoutubeSyncError extends Error {
  constructor(message: string, readonly code: "missing_api_key" | "provider_unavailable" | "channel_not_found" | "no_channels") {
    super(message)
    this.name = "YoutubeSyncError"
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

function publicVideoIds(items: UploadsResponse["items"], channelId: string) {
  return (items ?? []).flatMap((item) => {
    const videoId = item.contentDetails?.videoId
    const title = item.snippet?.title?.trim()
    const thumbnailUrl = firstThumbnail(item.snippet?.thumbnails)
    if (!videoId || !/^[\w-]{11}$/.test(videoId) || !title || /^(private|deleted) video$/i.test(title) || item.snippet?.channelId !== channelId || !thumbnailUrl) return []
    return [{ videoId, title, publishedAt: item.contentDetails?.videoPublishedAt ?? null, thumbnailUrl }]
  })
}

export async function syncYoutubeChannel(channel: YoutubeChannel, apiKey: string | undefined, fetcher: Fetcher = fetch): Promise<YoutubeChannel> {
  const identity = youtubeChannelIdentity(channel.url)
  const knownChannelId = channel.channelId ?? identity.channelId
  if (!apiKey && knownChannelId) return syncYoutubeChannelFromFeed(channel, knownChannelId, fetcher)
  if (!apiKey) throw new YoutubeSyncError("Set YOUTUBE_API_KEY to sync a new channel URL and retrieve profile and subscriber statistics.", "missing_api_key")
  const channelUrl = new URL("https://youtube.googleapis.com/youtube/v3/channels")
  channelUrl.searchParams.set("part", "snippet,statistics,contentDetails")
  channelUrl.searchParams.set("maxResults", "1")
  channelUrl.searchParams.set("key", apiKey)
  if (knownChannelId) channelUrl.searchParams.set("id", knownChannelId)
  else channelUrl.searchParams.set("forHandle", identity.handle)

  const channels = await fetchYouTubeJson<YouTubeResponse>(channelUrl, fetcher)
  const found = channels.items?.[0]
  const channelId = found?.id
  const uploadsId = found?.contentDetails?.relatedPlaylists?.uploads
  if (!channelId || !/^UC[\w-]{22}$/.test(channelId) || !uploadsId) throw new YoutubeSyncError("The YouTube channel could not be found or has no public uploads.", "channel_not_found")

  const uploadsUrl = new URL("https://youtube.googleapis.com/youtube/v3/playlistItems")
  uploadsUrl.searchParams.set("part", "snippet,contentDetails")
  uploadsUrl.searchParams.set("playlistId", uploadsId)
  uploadsUrl.searchParams.set("maxResults", String(YOUTUBE_CHANNEL_VIDEO_LIMIT))
  uploadsUrl.searchParams.set("key", apiKey)
  const uploads = await fetchYouTubeJson<UploadsResponse>(uploadsUrl, fetcher)
  const candidates = publicVideoIds(uploads.items, channelId)

  const videos: YoutubeVideo[] = []
  if (candidates.length) {
    const privacyUrl = new URL("https://youtube.googleapis.com/youtube/v3/videos")
    privacyUrl.searchParams.set("part", "status")
    privacyUrl.searchParams.set("id", candidates.map((video) => video.videoId).join(","))
    privacyUrl.searchParams.set("key", apiKey)
    const privacy = await fetchYouTubeJson<VideoPrivacyResponse>(privacyUrl, fetcher)
    const publicIds = new Set((privacy.items ?? []).filter((video) => video.status?.privacyStatus === "public").map((video) => video.id))
    for (const video of candidates) {
      if (publicIds.has(video.videoId)) {
        videos.push({ ...video, publishedAt: video.publishedAt && Number.isFinite(Date.parse(video.publishedAt)) ? new Date(video.publishedAt).toISOString() : null })
      }
    }
  }

  const snippet = found?.snippet
  const thumbnails = snippet?.thumbnails
  const avatarUrl = firstThumbnail(thumbnails)
  return {
    ...channel,
    channelId,
    name: snippet?.title?.trim() || channel.name,
    handle: snippet?.customUrl?.startsWith("@") ? snippet.customUrl : channel.handle || identity.handle,
    description: snippet?.description?.trim().slice(0, 1000) ?? channel.description,
    avatarUrl: avatarUrl ?? channel.avatarUrl,
    subscriberCount: found?.statistics?.hiddenSubscriberCount ? null : parseNonNegativeCount(found?.statistics?.subscriberCount),
    videoCount: parseNonNegativeCount(found?.statistics?.videoCount),
    videos,
    lastSyncedAt: new Date().toISOString(),
  }
}

export async function syncYoutubeCommunity(options: { force?: boolean; now?: Date; fetcher?: Fetcher } = {}) {
  const apiKey = process.env.YOUTUBE_API_KEY?.trim()
  const settings = await getLandingPageSettings()
  const activeChannels = settings.youtubeCommunity.channels.filter((channel) => channel.enabled)
  if (!activeChannels.length) throw new YoutubeSyncError("Add and enable at least one YouTube channel before syncing.", "no_channels")

  const now = options.now ?? new Date()
  const due = activeChannels.filter((channel) => options.force || !channel.lastSyncedAt || now.getTime() - Date.parse(channel.lastSyncedAt) >= YOUTUBE_CHANNEL_SYNC_INTERVAL_MS)
  if (!due.length) return { synced: 0, skipped: activeChannels.length, failed: [] as Array<{ channelId: string; reason: string }> }

  const failures: Array<{ channelId: string; reason: string }> = []
  const syncedById = new Map<string, YoutubeChannel>()
  for (const channel of due) {
    try {
      syncedById.set(channel.id, await syncYoutubeChannel(channel, apiKey, options.fetcher))
    } catch (error) {
      failures.push({
        channelId: channel.id,
        reason: error instanceof YoutubeSyncError ? error.message : "Channel data could not be synchronized.",
      })
    }
  }

  if (syncedById.size) {
    await saveYoutubeCommunity({
      channels: settings.youtubeCommunity.channels.map((channel) => syncedById.get(channel.id) ?? channel),
    })
  }
  return { synced: syncedById.size, skipped: activeChannels.length - due.length, failed: failures }
}
