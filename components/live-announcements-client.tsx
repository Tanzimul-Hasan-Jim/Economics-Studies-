"use client"

import { type FormEvent, startTransition, useCallback, useEffect, useOptimistic, useState } from "react"
import { createRealtimeClient, type LiveQueryState, type SealedLiveQuery } from "@neon/realtime/client"
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react"

import type { LiveAnnouncementRow } from "@/lib/realtime"

type OptimisticAnnouncement = LiveAnnouncementRow & {
  readonly pending?: boolean
}

type AnnouncementMutation = {
  readonly type: "create"
  readonly announcement: LiveAnnouncementRow
}

interface Props {
  realtimeUrl: string
  sealedQuery: SealedLiveQuery<LiveAnnouncementRow>
  initialData: LiveAnnouncementRow[]
  isAdmin: boolean
}

function LocalTime({ date }: { date: Date }) {
  const [formatted, setFormatted] = useState("")
  useEffect(() => {
    setFormatted(date instanceof Date ? date.toLocaleString() : new Date(date).toLocaleString())
  }, [date])

  const iso = date instanceof Date ? date.toISOString() : new Date(date).toISOString()
  return <time dateTime={iso}>{formatted || iso}</time>
}

function describeStatus(status: LiveQueryState["status"]) {
  switch (status) {
    case "connecting":
      return "Connecting to live updates"
    case "live":
      return "Live"
    case "stale":
      return "Refreshing subscription"
    case "error":
      return "Live updates stopped"
    case "closed":
      return "Disconnected"
  }
}

function LiveAnnouncementsFeed({
  sealedQuery,
  initialData,
  isAdmin,
}: Omit<Props, "realtimeUrl">) {
  const [query] = useState(sealedQuery)
  const [mutationError, setMutationError] = useState<string>()

  const refreshQuery = useCallback(async () => {
    const res = await fetch("/api/live-announcements/live", { method: "POST" })
    if (!res.ok) {
      throw new Error(`Could not refresh live query (${res.status})`)
    }
    return (await res.json()) as SealedLiveQuery<LiveAnnouncementRow>
  }, [])

  const { data, status, error, utils } = useLiveQuery(query, {
    refreshQuery,
    initialData,
  })

  const [announcements, addOptimistic] = useOptimistic<
    readonly OptimisticAnnouncement[],
    AnnouncementMutation
  >(data ?? initialData, (current, mutation) => {
    if (current.some((item) => item.id === mutation.announcement.id)) {
      return current
    }
    return [{ ...mutation.announcement, pending: true }, ...current]
  })

  function handlePublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const formData = new FormData(form)
    const title = String(formData.get("title") ?? "").trim()
    const message = String(formData.get("message") ?? "").trim()
    const category = String(formData.get("category") ?? "notice").trim() || "notice"

    if (!title || !message) return

    const newItem: LiveAnnouncementRow = {
      id: crypto.randomUUID(),
      title,
      message,
      category,
      created_at: new Date(),
    }

    form.reset()
    setMutationError(undefined)

    startTransition(async () => {
      addOptimistic({ type: "create", announcement: newItem })
      try {
        const res = await fetch("/api/live-announcements", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: newItem.id,
            title: newItem.title,
            message: newItem.message,
            category: newItem.category,
          }),
        })
        if (!res.ok) {
          throw new Error(`Publish failed (${res.status})`)
        }
        const result = (await res.json()) as
          | { kind: "committed"; txid: string }
          | { kind: "unchanged" }
        if (result.kind === "committed") {
          await utils.awaitTxId(result.txid, 10_000)
        }
      } catch {
        setMutationError("Could not confirm the announcement update.")
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Live Announcements</h1>
          <p className="text-sm text-slate-600">
            Streaming updates directly from Neon Postgres via Neon Realtime.
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${
            status === "live"
              ? "bg-emerald-50 text-emerald-700"
              : status === "error"
                ? "bg-rose-50 text-rose-700"
                : "bg-amber-50 text-amber-700"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              status === "live"
                ? "bg-emerald-500"
                : status === "error"
                  ? "bg-rose-500"
                  : "bg-amber-500"
            }`}
          />
          {describeStatus(status)}
        </span>
      </div>

      {status === "error" && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          Live updates stopped: {error.message}
        </p>
      )}

      {isAdmin && (
        <form
          onSubmit={handlePublish}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <h2 className="text-base font-semibold text-slate-900">Publish Live Announcement</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              name="title"
              required
              maxLength={160}
              placeholder="Announcement title"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <select
              name="category"
              defaultValue="notice"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="notice">Notice</option>
              <option value="class">Class Update</option>
              <option value="exam">Quiz & Exam</option>
            </select>
          </div>
          <textarea
            name="message"
            required
            maxLength={1000}
            rows={2}
            placeholder="Write an update for students..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Publish Live Update
          </button>
          {mutationError && (
            <p role="alert" className="text-sm text-rose-700">
              {mutationError}
            </p>
          )}
        </form>
      )}

      {announcements.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No live announcements yet.
        </div>
      ) : (
        <ul className="space-y-3">
          {announcements.map((item) => (
            <li
              key={item.id}
              aria-busy={item.pending}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium uppercase text-slate-700">
                    {item.category}
                  </span>
                  <h3 className="font-semibold text-slate-900">{item.title}</h3>
                </div>
                <span className="text-xs text-slate-500">
                  {item.pending ? "Syncing..." : <LocalTime date={item.created_at} />}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{item.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function LiveAnnouncementsClient({
  realtimeUrl,
  sealedQuery,
  initialData,
  isAdmin,
}: Props) {
  const [client] = useState(() => createRealtimeClient({ url: realtimeUrl }))

  return (
    <RealtimeProvider client={client}>
      <LiveAnnouncementsFeed
        sealedQuery={sealedQuery}
        initialData={initialData}
        isAdmin={isAdmin}
      />
    </RealtimeProvider>
  )
}
