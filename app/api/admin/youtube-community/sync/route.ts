import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"
import { syncYoutubeCommunity, YoutubeSyncError } from "@/lib/youtube-sync"

export const dynamic = "force-dynamic"

async function authorize() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to continue." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function POST() {
  const denied = await authorize()
  if (denied) return denied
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
