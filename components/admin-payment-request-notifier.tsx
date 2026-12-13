"use client"

import { useEffect } from "react"
import { toast } from "sonner"
import { POLLING_INTERVAL_MS } from "@/lib/polling-policy"

type NewPaymentRequest = { id: string; studentName: string; courseTitle: string; amount: number }
type NewBookOrder = { id: string; studentName: string; bookTitle: string; amount: number }

export function AdminPaymentRequestNotifier() {
  useEffect(() => {
    let active = true
    let checking = false
    const seen = new Set<string>()
    try {
      const storedIds = JSON.parse(sessionStorage.getItem("admin_seen_payment_request_ids") ?? "[]") as unknown
      if (Array.isArray(storedIds)) storedIds.filter((id): id is string => typeof id === "string").forEach((id) => seen.add(id))
    } catch {
      // Keep working without browser session storage.
    }

    async function checkForRequests() {
      if (!active || checking || document.visibilityState !== "visible" || !navigator.onLine) return
      checking = true
      try {
        const response = await fetch("/api/admin/payment-requests/notifications", { cache: "no-store" })
        if (!response.ok) return
        const data = await response.json() as { requests: NewPaymentRequest[]; bookOrders?: NewBookOrder[] }
        if (!active) return
        const freshRequests = data.requests.filter((payment) => !seen.has(payment.id))
        const freshBookOrders = (data.bookOrders ?? []).filter((order) => !seen.has(`book:${order.id}`))
        if (freshRequests.length) {
          const latestRequest = freshRequests[0]
          toast(freshRequests.length === 1 ? "New payment request" : "New payment requests", {
            description: freshRequests.length === 1
              ? `${latestRequest.studentName} · ${latestRequest.courseTitle} · ৳ ${latestRequest.amount.toLocaleString()}`
              : `${freshRequests.length} new requests. Latest: ${latestRequest.studentName} · ${latestRequest.courseTitle} · ৳ ${latestRequest.amount.toLocaleString()}`,
            duration: 12_000,
            action: {
              label: "Review",
              onClick: () => window.location.assign("/admin?tab=payments"),
            },
          })
          freshRequests.forEach((payment) => seen.add(payment.id))
        }
        if (freshBookOrders.length) {
          const latestOrder = freshBookOrders[0]
          toast(freshBookOrders.length === 1 ? "New book payment" : "New book payments", {
            description: freshBookOrders.length === 1
              ? `${latestOrder.studentName} · ${latestOrder.bookTitle} · ৳${latestOrder.amount.toLocaleString()}`
              : `${freshBookOrders.length} new book orders. Latest: ${latestOrder.studentName} · ${latestOrder.bookTitle} · ৳${latestOrder.amount.toLocaleString()}`,
            duration: 12_000,
            action: {
              label: "Review books",
              onClick: () => window.location.assign("/admin?tab=books"),
            },
          })
          freshBookOrders.forEach((order) => seen.add(`book:${order.id}`))
        }
        if (seen.size > 500) {
          const oldestIds = Array.from(seen).slice(0, seen.size - 300)
          oldestIds.forEach((id) => seen.delete(id))
        }
        sessionStorage.setItem("admin_seen_payment_request_ids", JSON.stringify(Array.from(seen)))
      } catch {
        // Poll again on the next interval if the admin dashboard is temporarily offline.
      } finally {
        checking = false
      }
    }

    void checkForRequests()
    const refreshWhenAvailable = () => { if (document.visibilityState === "visible" && navigator.onLine) void checkForRequests() }
    const interval = window.setInterval(() => void checkForRequests(), POLLING_INTERVAL_MS.adminPaymentRequests)
    document.addEventListener("visibilitychange", refreshWhenAvailable)
    window.addEventListener("online", refreshWhenAvailable)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", refreshWhenAvailable)
      window.removeEventListener("online", refreshWhenAvailable)
    }
  }, [])

  return null
}
