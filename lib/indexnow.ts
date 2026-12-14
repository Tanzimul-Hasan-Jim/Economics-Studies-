import { publicSiteUrl } from "./public-site-url.ts"

// IndexNow ownership keys are intentionally public and are served from this path.
export const indexNowKey = "0392a786692d4819582d889ad64ca14a"
export const indexNowKeyLocation = `${publicSiteUrl()}/${indexNowKey}.txt`

export function buildIndexNowPayload(values: string[], siteUrl = publicSiteUrl()) {
  const origin = new URL(siteUrl).origin
  const urlList = [...new Set(values.flatMap((value) => {
    try {
      if (/\s/u.test(value) || value.startsWith("//") || (!value.startsWith("/") && !value.startsWith("https://"))) return []
      const url = new URL(value, origin)
      if (url.protocol !== "https:" || url.origin !== origin || url.username || url.password || url.hash) return []
      return [url.href]
    } catch {
      return []
    }
  }))].slice(0, 1000)
  if (urlList.length === 0) return null
  return {
    host: new URL(origin).hostname,
    key: indexNowKey,
    keyLocation: indexNowKeyLocation,
    urlList,
  }
}

/** Best-effort URL-change notice. IndexNow speeds discovery for Bing and peers; it does not guarantee indexing or ranking. */
export async function submitIndexNowUrls(values: string[], fetcher: typeof fetch = fetch) {
  const payload = buildIndexNowPayload(values)
  if (!payload) return false
  try {
    const response = await fetcher("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(1800),
      cache: "no-store",
    })
    if (response.ok) return true
    console.warn("IndexNow URL submission was not accepted.", response.status)
  } catch {
    console.warn("IndexNow URL submission could not reach the endpoint.")
  }
  return false
}
