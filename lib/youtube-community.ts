import { z } from "zod"
import { YOUTUBE_CHANNEL_STATS_SYNC_INTERVAL_MS } from "./youtube-sync-policy.ts"

export { YOUTUBE_CHANNEL_STATS_SYNC_INTERVAL_MS, YOUTUBE_CHANNEL_VIDEOS_SYNC_INTERVAL_MS } from "./youtube-sync-policy.ts"
/** Backward-compatible alias for callers referring to the channel-stat refresh interval. */
export const YOUTUBE_CHANNEL_SYNC_INTERVAL_MS = YOUTUBE_CHANNEL_STATS_SYNC_INTERVAL_MS
export const YOUTUBE_CHANNEL_VIDEO_LIMIT = 12
export const YOUTUBE_CHANNEL_LIMIT = 12

const channelUrlSchema = z.string().trim().url().max(300).refine((value) => {
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" || !["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) return false
    return /^\/@[\w.-]{3,30}\/?$/.test(url.pathname) || /^\/channel\/UC[\w-]{22}\/?$/.test(url.pathname)
  } catch {
    return false
  }
}, "Use a YouTube channel handle URL or channel ID URL.")

const youtubeVideoSchema = z.object({
  videoId: z.string().regex(/^[\w-]{11}$/),
  title: z.string().trim().min(1).max(200),
  publishedAt: z.string().datetime().nullable(),
  thumbnailUrl: z.string().url().max(1000).refine((value) => {
    try {
      const url = new URL(value)
      return url.protocol === "https:" && (["i.ytimg.com", "img.youtube.com"].includes(url.hostname) || /^i\d+\.ytimg\.com$/.test(url.hostname))
    } catch {
      return false
    }
  }),
})

export const youtubeChannelSchema = z.object({
  id: z.string().trim().min(1).max(80),
  url: channelUrlSchema,
  channelId: z.string().regex(/^UC[\w-]{22}$/).nullable().default(null),
  name: z.string().trim().max(120).default(""),
  handle: z.string().trim().max(50).default(""),
  description: z.string().trim().max(1000).default(""),
  avatarUrl: z.string().url().max(1000).nullable().default(null).refine((value) => {
    if (!value) return true
    try {
      const url = new URL(value)
      return url.protocol === "https:" && (url.hostname.endsWith(".ggpht.com") || url.hostname.endsWith(".googleusercontent.com"))
    } catch {
      return false
    }
  }),
  subscriberCount: z.number().int().nonnegative().nullable().default(null),
  videoCount: z.number().int().nonnegative().nullable().default(null),
  videos: z.array(youtubeVideoSchema).max(YOUTUBE_CHANNEL_VIDEO_LIMIT).default([]),
  enabled: z.boolean().default(true),
  lastSyncedAt: z.string().datetime().nullable().default(null),
  statsSyncedAt: z.string().datetime().nullable().default(null),
  videosSyncedAt: z.string().datetime().nullable().default(null),
  lastSyncStatus: z.enum(["success", "partial", "error"]).nullable().default(null),
  lastSyncError: z.string().trim().max(240).nullable().default(null),
  lastSyncAttemptAt: z.string().datetime().nullable().default(null),
}).strict()

export const youtubeCommunitySchema = z.object({
  enabled: z.boolean().default(true),
  /** Historical reach is stored separately until its overlap with current enrollments can be proven. */
  historicalStudentReach: z.number().int().min(0).max(100_000_000).nullable().default(null),
  historicalStudentReachVerifiedAt: z.string().datetime().nullable().default(null),
  statisticsVisibility: z.object({
    students: z.boolean().default(true),
    subscribers: z.boolean().default(true),
    courses: z.boolean().default(true),
    videos: z.boolean().default(true),
  }).default({ students: true, subscribers: true, courses: true, videos: true }),
  channels: z.array(youtubeChannelSchema).max(YOUTUBE_CHANNEL_LIMIT).default([]),
}).default({
  enabled: true,
  historicalStudentReach: null,
  historicalStudentReachVerifiedAt: null,
  statisticsVisibility: { students: true, subscribers: true, courses: true, videos: true },
  channels: [],
}).refine((value) => {
  const urls = value.channels.map((channel) => channel.url.toLocaleLowerCase())
  const ids = value.channels.map((channel) => channel.channelId).filter((id): id is string => Boolean(id))
  return new Set(urls).size === urls.length && new Set(ids).size === ids.length
}, "Each YouTube channel can only be added once.")

export type YoutubeVideo = z.infer<typeof youtubeVideoSchema>
export type YoutubeChannel = z.infer<typeof youtubeChannelSchema>
export type YoutubeCommunity = z.infer<typeof youtubeCommunitySchema>

export const defaultYoutubeCommunity: YoutubeCommunity = {
  enabled: true,
  historicalStudentReach: null,
  historicalStudentReachVerifiedAt: null,
  statisticsVisibility: { students: true, subscribers: true, courses: true, videos: true },
  channels: [{
    id: "economics-studies-official",
    url: "https://www.youtube.com/@economicsstudies2046",
    channelId: "UCTqAWDnFrXbP78sC4dPEb6Q",
    name: "Economics Studies",
    handle: "@economicsstudies2046",
    description: "",
    avatarUrl: null,
    subscriberCount: null,
    videoCount: null,
    videos: [],
    enabled: true,
    lastSyncedAt: null,
    statsSyncedAt: null,
    videosSyncedAt: null,
    lastSyncStatus: null,
    lastSyncError: null,
    lastSyncAttemptAt: null,
  }],
}

export function normalizeYoutubeCommunitySettings(value?: YoutubeCommunity): YoutubeCommunity {
  if (!value) return defaultYoutubeCommunity
  if (value.enabled && value.channels.length === 0) {
    return { ...value, channels: defaultYoutubeCommunity.channels }
  }
  return value
}

export function youtubeChannelIdentity(urlValue: string) {
  const url = new URL(channelUrlSchema.parse(urlValue))
  const idMatch = url.pathname.match(/^\/channel\/(UC[\w-]{22})\/?$/)
  if (idMatch) return { channelId: idMatch[1], handle: "" }
  const handle = url.pathname.match(/^\/@([\w.-]{3,30})\/?$/)?.[1]
  if (!handle) throw new Error("Use a YouTube channel handle URL or channel ID URL.")
  return { channelId: null, handle: `@${handle}` }
}
