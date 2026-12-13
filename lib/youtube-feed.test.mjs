import test from "node:test"
import assert from "node:assert/strict"
import { parseYoutubePublicFeed } from "./youtube-feed.ts"

const channelId = "UCTqAWDnFrXbP78sC4dPEb6Q"

test("parses verified public videos and decodes XML titles", () => {
  const xml = `<feed><title>Economics Studies</title><yt:channelId>${channelId}</yt:channelId><entry><yt:videoId>abcdefghijk</yt:videoId><title>Supply &amp; Demand</title><published>2026-12-12T12:00:00Z</published><media:thumbnail url="https://i2.ytimg.com/vi/abcdefghijk/hqdefault.jpg"/></entry></feed>`
  const result = parseYoutubePublicFeed(xml, channelId)
  assert.equal(result.name, "Economics Studies")
  assert.equal(result.videos[0]?.title, "Supply & Demand")
  assert.equal(result.videos[0]?.videoId, "abcdefghijk")
})

test("rejects a mismatched channel and filters invalid video and thumbnail URLs", () => {
  assert.throws(() => parseYoutubePublicFeed("<feed><yt:channelId>UCwrong</yt:channelId></feed>", channelId), /did not match/)
  const xml = `<feed><title>Channel</title><yt:channelId>${channelId}</yt:channelId><entry><yt:videoId>abcdefghijk</yt:videoId><title>Bad image</title><media:thumbnail url="https://evil.example/image.jpg"/></entry></feed>`
  assert.deepEqual(parseYoutubePublicFeed(xml, channelId).videos, [])
})

test("accepts YouTube RSS channel IDs that omit the standard UC prefix", () => {
  const xml = `<feed><title>Economics Studies</title><yt:channelId>${channelId.slice(2)}</yt:channelId></feed>`
  assert.equal(parseYoutubePublicFeed(xml, channelId).channelId, channelId.slice(2))
})

test("channel schema accepts official YouTube regional thumbnail hosts", async () => {
  const { defaultYoutubeCommunity, youtubeChannelSchema } = await import("./youtube-community.ts")
  const channel = defaultYoutubeCommunity.channels[0]
  const video = { videoId: "abcdefghijk", title: "Lesson", publishedAt: null }
  assert.equal(youtubeChannelSchema.safeParse({ ...channel, videos: [{ ...video, thumbnailUrl: "https://i2.ytimg.com/vi/abcdefghijk/hqdefault.jpg" }] }).success, true)
  assert.equal(youtubeChannelSchema.safeParse({ ...channel, videos: [{ ...video, thumbnailUrl: "https://evil.example/vi/abcdefghijk/hqdefault.jpg" }] }).success, false)
})

test("legacy community settings receive safe visibility defaults without inventing historical reach", async () => {
  const { defaultYoutubeCommunity, normalizeYoutubeCommunitySettings, youtubeCommunitySchema } = await import("./youtube-community.ts")
  const legacyChannel = { ...defaultYoutubeCommunity.channels[0] }
  delete legacyChannel.lastSyncStatus
  delete legacyChannel.lastSyncError
  delete legacyChannel.lastSyncAttemptAt
  const parsed = youtubeCommunitySchema.parse({ channels: [legacyChannel] })
  assert.equal(parsed.enabled, true)
  assert.equal(parsed.historicalStudentReach, null)
  assert.equal(parsed.historicalStudentReachVerifiedAt, null)
  assert.deepEqual(parsed.statisticsVisibility, { students: true, subscribers: true, courses: true, videos: true })
  assert.equal(parsed.channels[0]?.lastSyncStatus, null)

  const emptyEnabled = youtubeCommunitySchema.parse({ ...parsed, channels: [] })
  assert.equal(normalizeYoutubeCommunitySettings(emptyEnabled).channels[0]?.channelId, defaultYoutubeCommunity.channels[0]?.channelId)
  const emptyDisabled = youtubeCommunitySchema.parse({ ...parsed, enabled: false, channels: [] })
  assert.deepEqual(normalizeYoutubeCommunitySettings(emptyDisabled).channels, [])
})
