export type PublicYoutubeFeedVideo = { videoId: string; title: string; publishedAt: string | null; thumbnailUrl: string }

function decodeXml(value: string) {
  return value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, key: string) => {
    if (key === "amp") return "&"
    if (key === "lt") return "<"
    if (key === "gt") return ">"
    if (key === "quot") return '"'
    if (key === "apos") return "'"
    const code = key.toLowerCase().startsWith("#x") ? Number.parseInt(key.slice(2), 16) : Number.parseInt(key.slice(1), 10)
    return Number.isFinite(code) && code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity
  })
}

function xmlText(xml: string, tag: string) {
  const escaped = tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  const value = xml.match(new RegExp(`<${escaped}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, "i"))?.[1]
  return value ? decodeXml(value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim()) : ""
}

export function parseYoutubePublicFeed(xml: string, expectedChannelId: string, limit = 12) {
  const channelId = xmlText(xml, "yt:channelId")
  if (channelId !== expectedChannelId && channelId !== expectedChannelId.replace(/^UC/, "")) throw new Error("The YouTube feed channel ID did not match the requested channel.")
  const name = xmlText(xml, "title").trim()
  const videos: PublicYoutubeFeedVideo[] = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].flatMap(([, entry]) => {
    const videoId = xmlText(entry, "yt:videoId")
    const title = xmlText(entry, "title").trim()
    const published = xmlText(entry, "published")
    const thumbnailUrl = entry.match(/<media:thumbnail\b[^>]*\burl="(https:\/\/[^"\s]+)"/i)?.[1]
    if (!/^[\w-]{11}$/.test(videoId) || !title || !thumbnailUrl) return []
    let hostname = ""
    try { hostname = new URL(thumbnailUrl).hostname } catch { return [] }
    if (hostname !== "i.ytimg.com" && !/^i\d+\.ytimg\.com$/.test(hostname)) return []
    return [{ videoId, title: title.slice(0, 200), publishedAt: Number.isFinite(Date.parse(published)) ? new Date(published).toISOString() : null, thumbnailUrl }]
  }).slice(0, limit)
  return { channelId, name, videos }
}
