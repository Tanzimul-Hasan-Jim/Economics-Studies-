export const YOUTUBE_CHANNEL_STATS_SYNC_INTERVAL_MS = 30 * 24 * 60 * 60 * 1000
export const YOUTUBE_CHANNEL_VIDEOS_SYNC_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000

export type YoutubeSyncTimestamps = {
  lastSyncedAt: string | null
  statsSyncedAt: string | null
  videosSyncedAt: string | null
  subscriberCount: number | null
  videoCount: number | null
  avatarUrl: string | null
}

function dueAt(value: string | null, intervalMs: number, now: number) {
  if (!value) return true
  const timestamp = Date.parse(value)
  return !Number.isFinite(timestamp) || now - timestamp >= intervalMs
}

export function getYoutubeSyncPlan(channel: YoutubeSyncTimestamps, now: Date, force = false) {
  const legacyStatsExist = channel.subscriberCount !== null || channel.videoCount !== null || channel.avatarUrl !== null
  const statsTimestamp = channel.statsSyncedAt ?? (legacyStatsExist ? channel.lastSyncedAt : null)
  const videoTimestamp = channel.videosSyncedAt ?? channel.lastSyncedAt
  return {
    statsDue: force || dueAt(statsTimestamp, YOUTUBE_CHANNEL_STATS_SYNC_INTERVAL_MS, now.getTime()),
    videosDue: force || dueAt(videoTimestamp, YOUTUBE_CHANNEL_VIDEOS_SYNC_INTERVAL_MS, now.getTime()),
  }
}
