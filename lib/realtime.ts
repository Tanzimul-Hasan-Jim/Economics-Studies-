import "server-only"

import { createRealtime, rawSql, type RawSqlQuery, type RealtimeServer } from "@neon/realtime/server"

export interface LiveAnnouncementRow {
  id: string
  title: string
  message: string
  category: string
  created_at: Date
}

function getDatabaseName() {
  const databaseUrl = process.env.DATABASE_URL
  if (!databaseUrl) return "neondb"
  try {
    const dbName = new URL(databaseUrl).pathname.replace(/^\//, "").trim()
    return dbName || "neondb"
  } catch {
    return "neondb"
  }
}

let cachedRealtime: RealtimeServer<RawSqlQuery<unknown>> | undefined

export function getRealtimeServer() {
  const secret = process.env.NEON_REALTIME_SECRET?.trim()
  if (!secret) {
    throw new Error("NEON_REALTIME_SECRET is required to seal Neon Realtime queries.")
  }

  if (!cachedRealtime) {
    cachedRealtime = createRealtime({
      secret,
      db: getDatabaseName(),
      debugMode: process.env.NODE_ENV === "development",
    })
  }

  return cachedRealtime
}

export function liveAnnouncementsQuery(limit = 20) {
  return rawSql<LiveAnnouncementRow>(
    `SELECT id, title, message, category, created_at
     FROM live_announcements
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  )
}
