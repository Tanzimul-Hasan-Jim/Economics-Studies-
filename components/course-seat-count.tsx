"use client"

import { useEffect, useState } from "react"
import { useLanguage } from "@/components/language-provider"

export function CourseSeatCount({ courseId, seatCapacity, enrolledCount }: { courseId: string; seatCapacity: number | null; enrolledCount: number }) {
  const { t, language } = useLanguage()
  const [remaining, setRemaining] = useState(seatCapacity == null ? null : Math.max(0, seatCapacity - enrolledCount))

  useEffect(() => {
    if (seatCapacity == null) return
    let active = true
    const refresh = async () => {
      try {
        const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/availability`, { cache: "no-store" })
        if (!response.ok) return
        const result = await response.json() as { seatsLeft?: number | null }
        if (active && (typeof result.seatsLeft === "number" || result.seatsLeft === null)) setRemaining(result.seatsLeft)
      } catch {
        // Keep showing the last known count if a refresh fails.
      }
    }
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh()
    }, 15_000)
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    document.addEventListener("visibilitychange", onVisibilityChange)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisibilityChange)
    }
  }, [courseId, seatCapacity])

  return <span aria-live="polite" aria-atomic="true">{remaining == null ? t("course.contactForAvailability") : `${remaining.toLocaleString(language === "bn" ? "bn-BD" : "en-BD")} ${t("course.seatsLeft")}`}</span>
}
