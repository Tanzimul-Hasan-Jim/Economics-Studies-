"use client"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"

type Order = { id: string; bookTitle: string; studentName: string; studentEmail: string; provider: string; transactionId: string; senderNumber: string; amount: number; submittedAt: string; status: string }

export function AdminBookOrders() {
  const { t } = useLanguage()
  const feedback = useOperationFeedback()
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState("")
  useEffect(() => {
    let active = true
    fetch("/api/admin/book-orders").then((r) => r.json()).then((data) => { if (active) setOrders(data.orders ?? []) }).catch(() => { if (active) setError(t("admin.orders.loadError")) })
    return () => { active = false }
  }, [t])
  async function review(id: string, decision: "approved" | "rejected") {
    try {
      const response = await fetch("/api/admin/book-orders", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, decision }) })
      const result = await response.json() as { error?: string }
      if (!response.ok) throw new Error(result.error || t("admin.orders.loadError"))
      setOrders((current) => current.map((order) => order.id === id ? { ...order, status: decision } : order))
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.orders.loadError"))
      feedback.showError(cause, { fallback: t("admin.orders.loadError") })
    }
  }
  return <section className="mt-10 space-y-3"><h2 className="text-xl font-black">{t("admin.orders.title")}</h2>{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}{orders.length ? orders.map((order) => <Card key={order.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="text-sm"><p className="font-bold">{order.bookTitle} · ৳{order.amount}</p><p>{order.studentName} ({order.studentEmail})</p><p>{order.provider} · TrxID {order.transactionId} · {order.senderNumber}</p><p className="text-slate-500">{order.status}</p></div>{order.status === "pending" && <div className="flex gap-2"><Button type="button" onClick={() => void review(order.id, "approved")}>{t("admin.orders.approve")}</Button><Button type="button" variant="outline" onClick={() => void review(order.id, "rejected")}>{t("admin.orders.reject")}</Button></div>}</Card>) : <p className="text-sm text-slate-600">{t("admin.orders.empty")}</p>}</section>
}
