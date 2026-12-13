import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { consumeRateLimit } from "@/lib/shared-rate-limit"
import { syncYoutubeCommunity, YoutubeSyncError } from "@/lib/youtube-sync"

export const dynamic = "force-dynamic"

export async function POST() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  try {
    const rate = await consumeRateLimit(`youtube-community-sync:${user.id}`, 3, 60 * 60_000)
    if (!rate.allowed) return NextResponse.json({ error: "Manual channel synchronization is limited to three requests per hour." }, { status: 429 })
  } catch (error) {
    console.error("YouTube manual synchronization rate limiter is unavailable.", error)
    return NextResponse.json({ error: "Synchronization is temporarily unavailable. Please try again shortly." }, { status: 503 })
  }
  try {
    return NextResponse.json(await syncYoutubeCommunity({ force: true }))
  } catch (error) {
    if (error instanceof YoutubeSyncError) {
      const status = error.code === "missing_api_key" ? 503 : error.code === "no_channels" ? 400 : 502
      return NextResponse.json({ error: error.message, code: error.code }, { status })
    }
    console.error("Admin YouTube channel sync failed.", error)
    return NextResponse.json({ error: "YouTube channel information could not be synchronized." }, { status: 500 })
  }
}
