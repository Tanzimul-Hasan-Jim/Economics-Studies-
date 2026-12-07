"use client"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
type Order = { id: string; bookTitle: string; studentName: string; studentEmail: string; provider: string; transactionId: string; senderNumber: string; amount: number; submittedAt: string; status: string }
export function AdminBookOrders() {
  const [orders, setOrders] = useState<Order[]>([]); const [error, setError] = useState("")
  useEffect(() => { fetch("/api/admin/book-orders").then((r) => r.json()).then((data) => setOrders(data.orders ?? [])).catch(() => setError("Could not load book orders.")) }, [])
  async function review(id: string, decision: "approved" | "rejected") { const r = await fetch("/api/admin/book-orders", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, decision }) }); const data = await r.json(); if (!r.ok) { setError(data.error); return } setOrders((current) => current.map((order) => order.id === id ? { ...order, status: decision } : order)) }
  return <section className="mt-10 space-y-3"><h2 className="text-xl font-black">Book payment approvals</h2>{error && <p role="alert" className="text-sm text-rose-700">{error}</p>}{orders.length ? orders.map((o) => <Card key={o.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="text-sm"><p className="font-bold">{o.bookTitle} · ৳{o.amount}</p><p>{o.studentName} ({o.studentEmail})</p><p>{o.provider} · TrxID {o.transactionId} · from {o.senderNumber}</p><p className="text-slate-500">{o.status}</p></div>{o.status === "pending" && <div className="flex gap-2"><Button type="button" onClick={() => void review(o.id, "approved")}>Approve</Button><Button type="button" variant="outline" onClick={() => void review(o.id, "rejected")}>Reject</Button></div>}</Card>) : <p className="text-sm text-slate-600">No book payment orders yet.</p>}</section>
}
