import { publicSiteUrl } from "@/lib/public-site-url"
import { buildLlmsIndex } from "@/lib/crawler-access"

export const dynamic = "force-static"

export function GET() {
  const site = publicSiteUrl()
  const content = buildLlmsIndex(site)

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
