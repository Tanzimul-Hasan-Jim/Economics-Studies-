import { getRealtimeServer, liveAnnouncementsQuery } from "@/lib/realtime"

export const dynamic = "force-dynamic"

export async function POST() {
  try {
    const sealedQuery = await getRealtimeServer().seal({
      query: liveAnnouncementsQuery(20),
    })

    return Response.json(sealedQuery, {
      headers: { "Cache-Control": "no-store" },
    })
  } catch (error) {
    console.error("Failed to seal live announcements query.", error)
    return Response.json(
      { error: "Neon Realtime is not configured on the server." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    )
  }
}
