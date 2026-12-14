export type AssistantLinkTarget = { href: string; external: boolean }

const publicPath = /^\/(?:$|courses(?:\/[^?#]*)?(?:\?[^#]*)?(?:#.*)?|books(?:\/[^?#]*)?(?:\?[^#]*)?(?:#.*)?|assistant(?:\/)?(?:\?[^#]*)?(?:#.*)?|about(?:\/)?(?:\?[^#]*)?(?:#.*)?|notices(?:\/)?(?:\?[^#]*)?(?:#.*)?|login(?:\/)?(?:\?[^#]*)?(?:#.*)?)/i
const externalHosts = new Set([
  "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be",
  "facebook.com", "www.facebook.com", "m.facebook.com", "fb.com",
  "wa.me", "api.whatsapp.com",
])

/** Accept only the canonical site, its public routes, and official social hosts. */
export function safeAssistantLink(value: string): AssistantLinkTarget | null {
  try {
    const url = new URL(value, "https://bdeconomics.com")
    if (url.protocol !== "https:") return null
    if (url.username || url.password || url.port) return null
    if (url.origin === "https://bdeconomics.com" && publicPath.test(`${url.pathname}${url.search}${url.hash}`)) {
      return { href: `${url.pathname}${url.search}${url.hash}`, external: false }
    }
    if (externalHosts.has(url.hostname)) return { href: url.toString(), external: true }
    return null
  } catch {
    return null
  }
}

export type AssistantMessagePart =
  | { type: "text"; value: string }
  | { type: "link"; label: string; href: string; external: boolean }

/** Parse Markdown links while dropping link behavior for unapproved destinations. */
export function parseAssistantMessageLinks(value: string): AssistantMessagePart[] {
  const parts: AssistantMessagePart[] = []
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g
  let cursor = 0
  for (const match of value.matchAll(pattern)) {
    const index = match.index ?? 0
    const fullMatch = match[0]
    if (index > cursor) parts.push({ type: "text", value: value.slice(cursor, index) })
    const target = safeAssistantLink(match[2])
    if (target) parts.push({ type: "link", label: match[1], ...target })
    else parts.push({ type: "text", value: fullMatch })
    cursor = index + fullMatch.length
  }
  if (cursor < value.length) parts.push({ type: "text", value: value.slice(cursor) })
  return parts.length ? parts : [{ type: "text", value }]
}
