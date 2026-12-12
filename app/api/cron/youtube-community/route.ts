import { timingSafeEqual } from "crypto"
import { NextResponse } from "next/server"

import { syncYoutubeCommunity } from "@/lib/youtube-sync"

export const dynamic = "force-dynamic"

function isAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret) return null
  const authorization = request.headers.get("authorization") ?? ""
  const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : ""
  const expectedBytes = Buffer.from(secret)
  const suppliedBytes = Buffer.from(supplied)
  return expectedBytes.length === suppliedBytes.length && timingSafeEqual(expectedBytes, suppliedBytes)
}

export async function GET(request: Request) {
  const authorized = isAuthorized(request)
  if (authorized === null) return NextResponse.json({ error: "Scheduler secret is not configured." }, { status: 503 })
  if (!authorized) return NextResponse.json({ error: "Unauthorized." }, { status: 401 })
  try {
    return NextResponse.json(await syncYoutubeCommunity())
  } catch (error) {
    console.error("Scheduled YouTube channel sync failed.", error)
    return NextResponse.json({ error: "YouTube channel information could not be synchronized." }, { status: 502 })
  }
}
