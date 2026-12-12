"use client"

import { type FormEvent, startTransition, useCallback, useEffect, useOptimistic, useState } from "react"
import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client"
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react"

import type { LiveAnnouncementRow } from "@/lib/realtime"
import { useLanguage } from "@/components/language-provider"
import { resolveLocalizedField } from "@/lib/i18n/types"
import { useOperationFeedback } from "@/components/operation-feedback"

type OptimisticAnnouncement = LiveAnnouncementRow & {
  readonly pending?: boolean
}

type AnnouncementMutation = {
  readonly type: "create"
  readonly announcement: LiveAnnouncementRow
}

const liveStatusMessages = {
  connecting: "live.status.connecting",
  live: "live.status.live",
  stale: "live.status.stale",
  error: "live.status.error",
  closed: "live.status.closed",
} as const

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

function LiveAnnouncementsFeed({
  sealedQuery,
  initialData,
  isAdmin,
}: Omit<Props, "realtimeUrl">) {
  const { language, t } = useLanguage()
  const feedback = useOperationFeedback()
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
    const titleBn = String(formData.get("titleBn") ?? "").trim()
    const messageBn = String(formData.get("messageBn") ?? "").trim()
    const category = String(formData.get("category") ?? "notice").trim() || "notice"

    if ((!title && !titleBn) || (!message && !messageBn)) {
      setMutationError(t("live.required"))
      return
    }

    const newItem: LiveAnnouncementRow = {
      id: crypto.randomUUID(),
      title: title || titleBn,
      message: message || messageBn,
      title_bn: titleBn || null,
      message_bn: messageBn || null,
      category,
      created_at: new Date(),
    }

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
            titleBn,
            messageBn,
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
        } else {
          throw new Error(t("live.publishFailed"))
        }
        form.reset()
        feedback.showSuccess()
      } catch (cause) {
        setMutationError(cause instanceof Error ? cause.message : t("live.publishFailed"))
        feedback.showError(cause, { fallback: t("live.publishFailed") })
      }
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t("live.title")}</h1>
          <p className="text-sm text-slate-600">
            {t("live.description")}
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
          {t(liveStatusMessages[status])}
        </span>
      </div>

      {status === "error" && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {t("live.stopped")}: {error.message}
        </p>
      )}

      {isAdmin && (
        <form
          onSubmit={handlePublish}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
          <h2 className="text-base font-semibold text-slate-900">{t("live.publishTitle")}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              name="title"
              maxLength={160}
              placeholder={t("live.titleEnglish")}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
            />
            <input name="titleBn" maxLength={160} placeholder={t("live.titleBengali")} className="rounded-lg border border-slate-300 px-3 py-2 text-sm sm:col-span-2" />
            <select
              name="category"
              defaultValue="notice"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="notice">{t("live.category.notice")}</option>
              <option value="class">{t("live.category.class")}</option>
              <option value="exam">{t("live.category.exam")}</option>
            </select>
          </div>
          <textarea
            name="message"
            maxLength={1000}
            rows={2}
            placeholder={t("live.messageEnglish")}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <textarea name="messageBn" maxLength={1000} rows={2} placeholder={t("live.messageBengali")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            {t("live.publish")}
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
          {t("live.empty")}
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
                  <h3 className="font-semibold text-slate-900">{resolveLocalizedField({ en: item.title, bn: item.title_bn ?? undefined }, language, item.title, "Announcement")}</h3>
                </div>
                <span className="text-xs text-slate-500">
                  {item.pending ? t("live.syncing") : <LocalTime date={item.created_at} />}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">{resolveLocalizedField({ en: item.message, bn: item.message_bn ?? undefined }, language, item.message)}</p>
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
