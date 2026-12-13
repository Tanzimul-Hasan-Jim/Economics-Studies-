"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Bell, CalendarClock, CheckCheck, CircleDollarSign, ClipboardCheck, FileText, GraduationCap, Megaphone, MessageCircle, ShieldAlert, Star, Video, Volume2, VolumeX } from "lucide-react"
import { createPortal } from "react-dom"
import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

import type { LearningNotification, NotificationKind } from "@/lib/course-notifications"
import { useLanguage } from "@/components/language-provider"
import { POLLING_INTERVAL_MS } from "@/lib/polling-policy"
import { resolveLocalizedField } from "@/lib/i18n/types"

type NotificationsResponse = {
  notifications: LearningNotification[]
  unreadCount: number
  emailWarning: string
  emailConfigured: boolean
}

function NotificationIcon({ kind }: { kind: NotificationKind }) {
  const className = "h-4 w-4"
  if (kind === "video") return <Video className={className} />
  if (kind === "live" || kind === "deadline") return <CalendarClock className={className} />
  if (kind === "quiz" || kind === "result") return <ClipboardCheck className={className} />
  if (kind === "assignment" || kind === "submission" || kind === "grade") return <FileText className={className} />
  if (kind === "lesson_question") return <MessageCircle className={className} />
  if (kind === "security") return <ShieldAlert className={className} />
  if (kind === "notice") return <Megaphone className={className} />
  if (kind === "review") return <Star className={className} />
  if (kind === "payment") return <CircleDollarSign className={className} />
  return <GraduationCap className={className} />
}

function formatNotificationDate(value: string, language: "en" | "bn") {
  return new Date(value).toLocaleString(language === "bn" ? "bn-BD" : "en-BD", {
    timeZone: "Asia/Dhaka",
    dateStyle: "medium",
    timeStyle: "short",
  })
}

const SOUND_PREF_KEY = "notification_sound_enabled"
const SOUND_SEEN_KEY = "notification_sound_seen_ids"

function getAudioContextConstructor() {
  if (typeof window === "undefined") return null
  const audioWindow = window as Window & { webkitAudioContext?: typeof AudioContext }
  return window.AudioContext || audioWindow.webkitAudioContext || null
}

function playNotificationSound(context: AudioContext | null, sound: AudioBuffer | null) {
  if (!context || !sound || context.state !== "running") return false
  try {
    const source = context.createBufferSource()
    const volume = context.createGain()
    source.buffer = sound
    volume.gain.value = 0.45
    source.connect(volume)
    volume.connect(context.destination)
    source.start()
    return true
  } catch {
    return false
  }
}

export function NotificationBell() {
  const { language, t } = useLanguage()
  const pathname = usePathname()
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLElement>(null)
  const [open, setOpen] = useState(false)
  const [portalReady, setPortalReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [notifications, setNotifications] = useState<LearningNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [emailConfigured, setEmailConfigured] = useState(false)
  const [warning, setWarning] = useState("")
  const [error, setError] = useState("")
  const [accessMessage, setAccessMessage] = useState("")
  const [soundEnabled, setSoundEnabled] = useState(true)
  const audioContextRef = useRef<AudioContext | null>(null)
  const soundBufferRef = useRef<AudioBuffer | null>(null)
  const pendingChimeRef = useRef(false)
  const soundEnabledRef = useRef(true)
  const seenApprovedPayments = useRef<Set<string> | null>(null)
  const seenLearningAlerts = useRef<Set<string> | null>(null)
  const seenAdminAlerts = useRef<Set<string> | null>(null)
  const seenSoundAlerts = useRef<Set<string> | null>(null)

  useEffect(() => {
    setPortalReady(true)
    try {
      const storedPref = localStorage.getItem(SOUND_PREF_KEY)
      if (storedPref === "false") {
        setSoundEnabled(false)
        soundEnabledRef.current = false
      }
    } catch {
      // Ignore storage errors and keep sound enabled by default.
    }

    void (async () => {
      const AudioCtor = getAudioContextConstructor()
      if (!AudioCtor) return
      try {
        const response = await fetch("/sounds/police-radio-bleep-edit.mp3")
        if (!response.ok) return
        if (!audioContextRef.current) audioContextRef.current = new AudioCtor()
        soundBufferRef.current = await audioContextRef.current.decodeAudioData(await response.arrayBuffer())
        const context = audioContextRef.current
        if (pendingChimeRef.current && soundEnabledRef.current && context.state === "running") {
          pendingChimeRef.current = false
          playNotificationSound(context, soundBufferRef.current)
        }
      } catch {
        // Keep notifications usable when audio is unavailable or the browser blocks sound.
      }
    })()

    const ensureAudioReady = () => {
      const AudioCtor = getAudioContextConstructor()
      if (!AudioCtor) return
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtor()
      }
      const ctx = audioContextRef.current
      if (ctx.state === "suspended") {
        void ctx.resume().then(() => {
          if (pendingChimeRef.current && soundEnabledRef.current && soundBufferRef.current) {
            pendingChimeRef.current = false
            playNotificationSound(ctx, soundBufferRef.current)
          }
        }).catch(() => undefined)
      } else if (pendingChimeRef.current && soundEnabledRef.current && soundBufferRef.current) {
        pendingChimeRef.current = false
        playNotificationSound(ctx, soundBufferRef.current)
      }
    }

    window.addEventListener("pointerdown", ensureAudioReady, { passive: true })
    window.addEventListener("keydown", ensureAudioReady, { passive: true })
    return () => {
      window.removeEventListener("pointerdown", ensureAudioReady)
      window.removeEventListener("keydown", ensureAudioReady)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (!rootRef.current?.contains(target) && !panelRef.current?.contains(target)) setOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", closeOnOutsidePointer)
    document.addEventListener("keydown", closeOnEscape)
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePointer)
      document.removeEventListener("keydown", closeOnEscape)
    }
  }, [open])

  const refresh = useCallback(async () => {
    const response = await fetch("/api/student/notifications", { cache: "no-store" })
    if (response.status === 401 || response.status === 403) {
      setNotifications([])
      setUnreadCount(0)
      seenSoundAlerts.current = null
      pendingChimeRef.current = false
      try {
        sessionStorage.removeItem(SOUND_SEEN_KEY)
      } catch {
        // Ignore session storage cleanup failure.
      }
      setAccessMessage(t(response.status === 401 ? "notifications.signIn" : "notifications.noAccess"))
      return
    }
    const result = await response.json()
    if (!response.ok) throw new Error(t("notifications.loadError"))
    const data = result as NotificationsResponse

    let seenSound = seenSoundAlerts.current
    if (seenSound === null) {
      let hadStoredBaseline = false
      const seeded = new Set<string>()
      try {
        const raw = sessionStorage.getItem(SOUND_SEEN_KEY)
        if (raw !== null) {
          const parsed: unknown = JSON.parse(raw)
          if (Array.isArray(parsed)) {
            hadStoredBaseline = true
            parsed.filter((id): id is string => typeof id === "string").forEach((id) => seeded.add(id))
          }
        }
      } catch {
        // Fall back to seeding from current fetch.
      }
      if (!hadStoredBaseline) {
        data.notifications.forEach((notification) => seeded.add(notification.id))
      }
      seenSound = seeded
      seenSoundAlerts.current = seeded
    }

    const freshUnreadForSound = data.notifications.filter(
      (notification) => !notification.isRead && !seenSound.has(notification.id),
    )
    if (freshUnreadForSound.length) {
      data.notifications.forEach((notification) => seenSound.add(notification.id))
      if (soundEnabledRef.current) {
        const AudioCtor = getAudioContextConstructor()
        if (AudioCtor && !audioContextRef.current) {
          audioContextRef.current = new AudioCtor()
        }
        const played = playNotificationSound(audioContextRef.current, soundBufferRef.current)
        if (!played) pendingChimeRef.current = true
      }
    } else {
      data.notifications.forEach((notification) => seenSound.add(notification.id))
    }
    if (seenSound.size > 500) {
      Array.from(seenSound).slice(0, seenSound.size - 300).forEach((id) => seenSound.delete(id))
    }
    try {
      sessionStorage.setItem(SOUND_SEEN_KEY, JSON.stringify(Array.from(seenSound)))
    } catch {
      // In-memory tracking still prevents duplicate sounds during this visit.
    }
    const adminNotifications = data.notifications.filter((notification) => notification.id.startsWith("admin-"))
    if (adminNotifications.length) {
      const seenAdmin = seenAdminAlerts.current ?? new Set<string>()
      if (seenAdminAlerts.current === null) {
        adminNotifications.forEach((notification) => seenAdmin.add(notification.id))
      } else {
        const fresh = adminNotifications.filter((notification) => !seenAdmin.has(notification.id))
        if (fresh.length) {
          const latest = fresh[0]
          toast(fresh.length === 1 ? latest.title : t("notifications.adminItems", { count: fresh.length }), {
            description: latest.message,
            duration: 12_000,
            action: { label: t("notifications.reviewAction"), onClick: () => window.location.assign(latest.href) },
          })
          fresh.forEach((notification) => seenAdmin.add(notification.id))
        }
      }
      if (seenAdmin.size > 500) Array.from(seenAdmin).slice(0, seenAdmin.size - 300).forEach((id) => seenAdmin.delete(id))
      seenAdminAlerts.current = seenAdmin
    }
    const seenAlerts = seenLearningAlerts.current ?? new Set<string>()
    if (seenLearningAlerts.current === null) {
      try {
        const storedIds: unknown = JSON.parse(sessionStorage.getItem("student_seen_learning_alert_ids") ?? "[]")
        if (Array.isArray(storedIds)) {
          storedIds.filter((id): id is string => typeof id === "string").forEach((id) => seenAlerts.add(id))
        }
      } catch {
        // Keep working without browser session storage.
      }
    }
    seenLearningAlerts.current = seenAlerts
    const newLearningAlerts = data.notifications.filter((notification) =>
      (notification.kind === "review" || notification.kind === "notice" || notification.id.startsWith("lesson-question-answer:") || notification.id.startsWith("assignment-submission:") || notification.id.startsWith("enrollment-removed:")) &&
      !notification.isRead &&
      !seenAlerts.has(notification.id),
    )
    for (const notification of newLearningAlerts) {
      const toastTitle = notification.kind === "notice"
        ? resolveLocalizedField(notification.localizedTitle, language, notification.title)
        : notification.kind === "review"
          ? t("notifications.reviewOpen")
          : notification.id.startsWith("lesson-question-answer:")
            ? t("notifications.questionAnswered")
            : notification.title
      toast(toastTitle, {
        description: notification.courseTitle + " ? " + resolveLocalizedField(notification.localizedMessage, language, notification.message),
        duration: notification.kind === "notice" ? 15_000 : 10_000,
        action: {
          label: notification.kind === "review" ? t("notifications.reviewAction") : t("notifications.view"),
          onClick: () => window.location.assign(notification.href),
        },
      })
      seenAlerts.add(notification.id)
    }
    if (seenAlerts.size > 500) {
      const olderIds = Array.from(seenAlerts).slice(0, seenAlerts.size - 300)
      olderIds.forEach((id) => seenAlerts.delete(id))
    }
    try {
      sessionStorage.setItem("student_seen_learning_alert_ids", JSON.stringify(Array.from(seenAlerts)))
    } catch {
      // The in-memory set still prevents duplicate alerts during this visit.
    }

    const seenApprovals = seenApprovedPayments.current ?? new Set<string>()
    if (seenApprovedPayments.current === null) {
      try {
        const storedIds: unknown = JSON.parse(sessionStorage.getItem("student_seen_payment_approval_ids") ?? "[]")
        if (Array.isArray(storedIds)) {
          storedIds.filter((id): id is string => typeof id === "string").forEach((id) => seenApprovals.add(id))
        }
      } catch {
        // Keep working without browser session storage.
      }
    }
    seenApprovedPayments.current = seenApprovals
    const newApprovals = data.notifications.filter((notification) =>
      notification.kind === "payment" &&
      notification.id.startsWith("payment:") &&
      notification.id.endsWith(":approved") &&
      !notification.isRead &&
      !seenApprovals.has(notification.id),
    )
    if (newApprovals.length) {
      newApprovals.forEach((notification) => seenApprovals.add(notification.id))
      const latestApproval = newApprovals[0]
      const courseNames = newApprovals.slice(0, 3).map((notification) => notification.courseTitle)
      const additionalCount = newApprovals.length - courseNames.length
      toast.success(t("notifications.paymentApproved"), {
        description: t("notifications.paymentApprovedDescription", { courses: courseNames.join(", "), extra: additionalCount }),
        duration: 10_000,
        action: {
          label: t("notifications.openCourse"),
          onClick: () => window.location.assign(latestApproval.href),
        },
      })
      if (seenApprovals.size > 500) {
        const olderIds = Array.from(seenApprovals).slice(0, seenApprovals.size - 300)
        olderIds.forEach((id) => seenApprovals.delete(id))
      }
      try {
        sessionStorage.setItem("student_seen_payment_approval_ids", JSON.stringify(Array.from(seenApprovals)))
      } catch {
        // The in-memory set still prevents duplicate alerts during this visit.
      }
    }
    setAccessMessage("")
    setNotifications(data.notifications)
    setUnreadCount(data.unreadCount)
    setEmailConfigured(data.emailConfigured)
    setWarning(data.emailWarning)
    setError("")
  }, [language, t])

  useEffect(() => {
    let active = true
    let refreshing = false
    const update = () => {
      if (!active || refreshing || document.visibilityState !== "visible" || !navigator.onLine) return
      refreshing = true
      void refresh().catch(() => {
        if (active) setError(t("notifications.loadError"))
      }).finally(() => {
        refreshing = false
        if (active) setLoading(false)
      })
    }
    update()
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine) update()
    }, POLLING_INTERVAL_MS.studentNotifications)
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible" && navigator.onLine) update()
    }
    const onOnline = () => { if (document.visibilityState === "visible") update() }
    document.addEventListener("visibilitychange", onVisibilityChange)
    window.addEventListener("online", onOnline)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      window.removeEventListener("online", onOnline)
    }
  }, [pathname, refresh, t])

  async function markRead(notificationId: string) {
    setNotifications((current) => current.map((item) => item.id === notificationId ? { ...item, isRead: true } : item))
    setUnreadCount((current) => Math.max(0, current - Number(notifications.some((item) => item.id === notificationId && !item.isRead))))
    try {
      if (notificationId.startsWith("admin-")) {
        const response = await fetch("/api/student/notifications", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "read", notificationId }),
        })
        if (!response.ok) throw new Error(t("notifications.updateError"))
        return
      }
      const response = await fetch("/api/student/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read", notificationId }),
      })
      if (!response.ok) throw new Error(t("notifications.updateError"))
    } catch {
      setError(t("notifications.updateError"))
      void refresh().catch(() => {
        setError(t("notifications.loadError"))
      })
    }
  }

  async function markAllRead() {
    try {
      const response = await fetch("/api/student/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "readAll" }),
      })
      if (!response.ok) throw new Error(t("notifications.updateError"))
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })))
      setUnreadCount(0)
    } catch {
      setError(t("notifications.updateError"))
    }
  }

  function toggleSound() {
    const next = !soundEnabled
    setSoundEnabled(next)
    soundEnabledRef.current = next
    if (!next) pendingChimeRef.current = false
    try {
      localStorage.setItem(SOUND_PREF_KEY, String(next))
    } catch {
      // Ignore storage failures.
    }
    if (next) {
      const AudioCtor = getAudioContextConstructor()
      if (AudioCtor && !audioContextRef.current) {
        audioContextRef.current = new AudioCtor()
      }
      const ctx = audioContextRef.current
      if (ctx?.state === "suspended") {
        void ctx.resume().then(() => {
          if (!playNotificationSound(ctx, soundBufferRef.current)) pendingChimeRef.current = true
        }).catch(() => undefined)
      } else {
        if (!playNotificationSound(ctx, soundBufferRef.current)) pendingChimeRef.current = true
      }
    }
  }

  const notificationPanel = open && portalReady ? createPortal(
    <section ref={panelRef} aria-label={t("notifications.title")} className="fixed left-3 right-3 top-[calc(env(safe-area-inset-top)+4.75rem)] z-[100] mx-auto flex max-h-[calc(100dvh-6rem)] w-auto max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:left-auto sm:right-4 sm:top-20 sm:mx-0 sm:w-96">
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="min-w-0"><h2 className="font-bold text-slate-950">{t("notifications.title")}</h2><p className="text-xs text-slate-500">{unreadCount ? t("notifications.unread", { count: unreadCount }) : t("notifications.allCaughtUp")}</p></div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? t("notifications.mute") : t("notifications.enableSound")}
            title={soundEnabled ? t("notifications.soundOn") : t("notifications.soundMuted")}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 hover:text-slate-950"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4 text-cyan-700" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
          </button>
          {unreadCount ? <button type="button" onClick={() => void markAllRead()} className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-cyan-800 hover:text-cyan-950"><CheckCheck className="h-4 w-4" />{t("notifications.markAllRead")}</button> : null}
        </div>
      </header>
      {error ? <p role="alert" className="m-3 shrink-0 rounded-lg bg-red-50 p-2 text-xs text-red-700">{error}</p> : null}
      {warning ? <p role="alert" className="m-3 shrink-0 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">{t("notifications.emailFailure")}</p> : null}
      {accessMessage ? <div className="px-4 py-8 text-center"><Bell className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-700">{accessMessage}</p><Link href="/login" onClick={() => setOpen(false)} className="mt-3 inline-flex rounded-full bg-cyan-700 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-800">{t("nav.signIn")}</Link></div> : null}
      {!accessMessage && !emailConfigured && !warning ? <p className="shrink-0 border-b border-slate-100 bg-amber-50 px-4 py-2 text-xs text-amber-900">{t("notifications.emailNotice")}</p> : null}
      {!accessMessage && notifications.length ? <ul className="min-h-0 overflow-y-auto overscroll-contain p-2">
        {notifications.slice(0, 60).map((notification) => (
          <li key={notification.id}>
            <Link
              href={notification.href}
              onClick={() => { setOpen(false); if (!notification.isRead) void markRead(notification.id) }}
              className={`flex gap-3 rounded-xl px-3 py-3 transition hover:bg-cyan-50 ${notification.isRead ? "bg-white" : "bg-cyan-50/60"}`}
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-cyan-800 shadow-sm"><NotificationIcon kind={notification.kind} /></span>
              <span className="min-w-0 flex-1">
                <strong className="block break-words text-sm text-slate-900">{resolveLocalizedField(notification.localizedTitle, language, notification.title)}</strong>
                <span className="mt-0.5 block break-words text-xs leading-5 text-slate-600">{resolveLocalizedField(notification.localizedMessage, language, notification.message)}</span>
                <span className="mt-1 block break-words text-[11px] text-slate-500">{notification.courseTitle} · {formatNotificationDate(notification.availableAt, language)}</span>
              </span>
              {!notification.isRead ? <span aria-label={t("notifications.unreadLabel")} className="mt-2 h-2 w-2 shrink-0 rounded-full bg-cyan-600" /> : null}
            </Link>
          </li>
        ))}
      </ul> : !accessMessage ? <div className="px-4 py-10 text-center"><Bell className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 text-sm font-semibold text-slate-700">{loading ? t("notifications.loading") : t("notifications.empty")}</p><p className="mt-1 text-xs text-slate-500">{t("notifications.emptyHelp")}</p></div> : null}
    </section>, document.body) : null

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={unreadCount ? t("notifications.buttonCount", { count: unreadCount }) : t("notifications.title")}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50"
      >
        <Bell aria-hidden="true" className="pointer-events-none block h-5 w-5 shrink-0" />
        {unreadCount ? <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadCount > 99 ? "99+" : unreadCount}</span> : null}
      </button>
      {notificationPanel}
    </div>
  )
}
