import { NextRequest, NextResponse } from "next/server"
import { legacyPublicRedirect } from "@/lib/legacy-public-redirect"

function originFor(envValue: string | undefined, protocols: string[]) {
  try {
    const url = new URL(envValue || "")
    return protocols.includes(url.protocol) ? url.origin : ""
  } catch {
    return ""
  }
}

function makeCsp(nonce: string) {
  const realtimeOrigin = originFor(process.env.NEXT_PUBLIC_NEON_REALTIME_URL || process.env.NEON_REALTIME_URL, ["https:", "wss:"])
  const storageOrigin = originFor(process.env.AWS_ENDPOINT_URL_S3, ["https:"])
  const realtimeSource = realtimeOrigin ? realtimeOrigin.replace(/^https:/, "wss:") : ""
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'self'",
    "form-action 'self' https://sandbox.sslcommerz.com https://securepay.sslcommerz.com",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://img.youtube.com https://drive.google.com https://drive.usercontent.google.com https://lh3.googleusercontent.com https://lh4.googleusercontent.com https://lh5.googleusercontent.com https://lh6.googleusercontent.com",
    "font-src 'self' data:",
    `connect-src 'self' https://generativelanguage.googleapis.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://sandbox.sslcommerz.com https://securepay.sslcommerz.com ${realtimeSource} ${storageOrigin}`.trim(),
    "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com https://sandbox.sslcommerz.com https://securepay.sslcommerz.com https://drive.google.com",
    `media-src 'self' blob: data: ${storageOrigin}`.trim(),
    "worker-src 'self' blob:",
  ].join("; ")
}

export function middleware(request: NextRequest) {
  const legacyLocation = legacyPublicRedirect(
    request.nextUrl.hostname,
    request.method,
    request.nextUrl.pathname,
    request.nextUrl.search,
  )
  if (legacyLocation) return NextResponse.redirect(legacyLocation, 308)

  const nonce = btoa(crypto.randomUUID())
  const policy = makeCsp(nonce)
  const requestHeaders = new Headers(request.headers)
  requestHeaders.set("x-nonce", nonce)
  // Next reads this request policy to add the nonce to its generated scripts.
  requestHeaders.set("Content-Security-Policy", policy)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  const headerName = process.env.CSP_MODE === "enforce"
    ? "Content-Security-Policy"
    : "Content-Security-Policy-Report-Only"
  response.headers.set(headerName, policy)
  if (process.env.VERCEL_ENV === "preview" || ["preview", "staging"].includes(process.env.APP_ENV?.trim().toLowerCase() ?? "")) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive")
  }
  return response
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico).*)"],
}
