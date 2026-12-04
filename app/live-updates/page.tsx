import { LiveAnnouncementsClient } from "@/components/live-announcements-client"
import { getCurrentUser } from "@/lib/auth"
import { prisma } from "@/lib/prisma"
import { getRealtimeServer, liveAnnouncementsQuery, type LiveAnnouncementRow } from "@/lib/realtime"

export const dynamic = "force-dynamic"

export default async function LiveUpdatesPage() {
  const realtimeUrl =
    process.env.NEXT_PUBLIC_NEON_REALTIME_URL || process.env.NEON_REALTIME_URL || ""

  const [user, rows, sealedQuery] = await Promise.all([
    getCurrentUser(),
    prisma.liveAnnouncement.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    realtimeUrl
      ? getRealtimeServer().seal({ query: liveAnnouncementsQuery(20) })
      : Promise.resolve(null),
  ])

  const initialData: LiveAnnouncementRow[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    message: row.message,
    title_bn: row.titleBn,
    message_bn: row.messageBn,
    category: row.category,
    created_at: row.createdAt,
  }))

  return (
    <section className="mx-auto max-w-4xl px-4 py-10">
      {sealedQuery && realtimeUrl ? (
        <LiveAnnouncementsClient
          realtimeUrl={realtimeUrl}
          sealedQuery={sealedQuery}
          initialData={initialData}
          isAdmin={user?.role === "ADMIN"}
        />
      ) : (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          Neon Realtime is not configured yet. Run <code>neon deploy</code> and{" "}
          <code>neon env pull --service postgres --service realtime</code> to enable live updates.
        </div>
      )}
    </section>
  )
}
