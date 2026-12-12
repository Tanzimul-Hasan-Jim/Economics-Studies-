"use client"

import { FormEvent, useCallback, useEffect, useState } from "react"
import Image from "next/image"
import { Archive, Check, CreditCard, LoaderCircle, Upload, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useLanguage } from "@/components/language-provider"
import { getCoursePaymentCode, paymentProviderLabels, paymentProviders, type ManualPaymentProvider, type PaymentProvider } from "@/lib/course-payment"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

type PaymentMethodSettings = { number: string; qrKey: string; qrMimeType: string }
type PaymentSettings = Record<ManualPaymentProvider, PaymentMethodSettings>
type PaymentRequest = {
  id: string
  courseId: string
  courseTitle: string
  studentName: string
  studentEmail: string
  provider: PaymentProvider
  transactionId: string
  senderNumber: string | null
  reference: string
  amount: number
  submittedAt: string
  status: "pending" | "approved" | "rejected"
  reviewedAt?: string
  reviewedByName?: string | null
  gatewayVerifiedAt?: string
  gatewayPaymentChannel?: string
  archivedAt?: string
}
type SmsReceipt = { transactionId: string; provider: ManualPaymentProvider; senderId: string; amount: number; receivedAt: string; matchedRequestId: string | null; studentName: string; courseTitle: string }
type ReviewMode = "admin" | "sms_assisted" | "gateway" | "both"

const emptyMethod = (): PaymentMethodSettings => ({ number: "", qrKey: "", qrMimeType: "" })
const emptySettings = (): PaymentSettings => ({ bkash: emptyMethod(), nagad: emptyMethod(), rocket: emptyMethod() })
const inputClass = "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init)
  const result = await response.json()
  if (!response.ok) throw apiOperationError(result.error || "The request could not be completed.", { issues: result.issues })
  return result as T
}

export function PaymentAdminPanel({ onApproved }: { onApproved: () => void }) {
  const { language, t } = useLanguage()
  const feedback = useOperationFeedback()
  const [settings, setSettings] = useState<PaymentSettings>(emptySettings)
  const [requests, setRequests] = useState<PaymentRequest[]>([])
  const [showArchived, setShowArchived] = useState(false)
  const [emailConfigured, setEmailConfigured] = useState(false)
  const [reviewMode, setReviewMode] = useState<ReviewMode>("admin")
  const [smsReceipts, setSmsReceipts] = useState<SmsReceipt[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [uploadingProvider, setUploadingProvider] = useState<ManualPaymentProvider | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const load = useCallback(async () => {
    const [nextSettings, paymentData, modeData] = await Promise.all([
      request<PaymentSettings>("/api/admin/payment-settings"),
      request<{ requests: PaymentRequest[]; smsReceipts: SmsReceipt[]; emailConfigured: boolean }>("/api/admin/payment-requests"),
      request<{ mode: ReviewMode }>("/api/admin/payment-review-mode"),
    ])
    setSettings(nextSettings)
    setRequests(paymentData.requests)
    setEmailConfigured(paymentData.emailConfigured)
    setSmsReceipts(paymentData.smsReceipts)
    setReviewMode(modeData.mode)
  }, [])

  async function changeReviewMode(mode: ReviewMode) {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const saved = await request<{ mode: ReviewMode }>("/api/admin/payment-review-mode", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      })
      setReviewMode(saved.mode)
      setNotice(mode === "admin"
        ? t("admin.paymentAdmin.modeManualSaved")
        : mode === "gateway"
          ? t("admin.paymentAdmin.modeGatewaySaved")
          : mode === "both"
            ? t("admin.paymentAdmin.modeBothSaved")
            : t("admin.paymentAdmin.modeSmsSaved"))
      feedback.showSuccess()
    } catch (cause) {
      setError(t("admin.paymentAdmin.actionError"))
      feedback.showError(cause, { fallback: t("admin.paymentAdmin.actionError") })
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    load()
      .catch(() => setError(t("admin.paymentAdmin.loadError")))
      .finally(() => setLoading(false))
  }, [load, t])

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError("")
    setNotice("")
    try {
      const saved = await request<PaymentSettings>("/api/admin/payment-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bkash: settings.bkash.number,
          nagad: settings.nagad.number,
          rocket: settings.rocket.number,
        }),
      })
      setSettings(saved)
      setNotice(t("admin.paymentAdmin.numbersSaved"))
      feedback.showSuccess()
    } catch (cause) {
      setError(t("admin.paymentAdmin.saveError"))
      feedback.showError(cause, { fallback: t("admin.paymentAdmin.saveError") })
    } finally {
      setBusy(false)
    }
  }

  async function uploadQr(provider: ManualPaymentProvider, file?: File) {
    if (!file) return
    const formData = new FormData()
    formData.append("provider", provider)
    formData.append("file", file)
    setUploadingProvider(provider)
    setError("")
    setNotice("")
    try {
      const saved = await request<PaymentMethodSettings>("/api/admin/payment-settings/qr", { method: "POST", body: formData })
      setSettings((current) => ({ ...current, [provider]: saved }))
      setNotice(t("admin.paymentAdmin.qrUploaded", { provider: paymentProviderLabels[provider] }))
      feedback.showSuccess()
    } catch (cause) {
      setError(t("admin.paymentAdmin.actionError"))
      feedback.showError(cause, { fallback: t("admin.paymentAdmin.actionError") })
    } finally {
      setUploadingProvider(null)
    }
  }

  async function review(item: PaymentRequest, decision: "approved" | "rejected") {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      await request<{ emailWarning?: string }>("/api/admin/payment-requests", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: item.id, decision }),
      })
      await load()
      if (decision === "approved") onApproved()
      setNotice(decision === "approved"
        ? t("admin.paymentAdmin.approved", { name: item.studentName })
        : t("admin.paymentAdmin.rejected", { name: item.studentName }))
      feedback.showSuccess()
    } catch (cause) {
      setError(t("admin.paymentAdmin.actionError"))
      feedback.showError(cause, { fallback: t("admin.paymentAdmin.actionError") })
    } finally {
      setBusy(false)
    }
  }

  async function archive(item: PaymentRequest) {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      await request<{ archived: boolean }>("/api/admin/payment-requests", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: item.id }),
      })
      await load()
      setNotice(t("admin.paymentAdmin.archivedNotice"))
    } catch {
      setError(t("admin.paymentAdmin.actionError"))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <div className="flex items-center justify-center py-16 text-slate-500"><LoaderCircle className="mr-2 h-5 w-5 animate-spin" />{t("admin.paymentAdmin.loading")}</div>

  const activeCount = requests.filter((item) => !item.archivedAt).length
  const archivedCount = requests.length - activeCount
  const transactionIdCounts = new Map<string, number>()
  for (const item of requests) {
    const transactionId = item.transactionId.trim().toUpperCase()
    transactionIdCounts.set(transactionId, (transactionIdCounts.get(transactionId) ?? 0) + 1)
  }
  const duplicateTransactionIds = new Set(
    [...transactionIdCounts].filter(([, count]) => count > 1).map(([transactionId]) => transactionId),
  )
  const sortedRequests = requests.filter((item) => Boolean(item.archivedAt) === showArchived).sort((a, b) =>
    Number(b.status === "pending") - Number(a.status === "pending") || b.submittedAt.localeCompare(a.submittedAt),
  )

  return <div className="space-y-6">
    {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
    {notice ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}

    {!emailConfigured ? <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{t("admin.paymentAdmin.emailWarning")}</p> : null}

    <Card className="p-5 sm:p-6">
      <h2 className="text-xl font-bold text-slate-950">{t("admin.paymentAdmin.mode")}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">{t("admin.paymentAdmin.modeHelp")}</p>
      <label className="mt-4 block max-w-xl text-sm font-semibold text-slate-700">{t("admin.paymentAdmin.chooseMode")}
        <select value={reviewMode} disabled={busy} onChange={(event) => void changeReviewMode(event.target.value as ReviewMode)} className={inputClass}>
          <option value="admin">{t("admin.paymentAdmin.manual")}</option>
          <option value="sms_assisted">{t("admin.paymentAdmin.sms")}</option>
          <option value="gateway">{t("admin.paymentAdmin.gateway")}</option>
          <option value="both">{t("admin.paymentAdmin.both")}</option>
        </select>
      </label>
      <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-950">{t("admin.paymentAdmin.smsWarning")}</p>
      <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
        <p className="font-semibold">{t("admin.paymentAdmin.gatewaySetup")}</p>
        <p className="mt-1">{t("admin.paymentAdmin.gatewayHelp")}</p>
      </div>
    </Card>

    <Card className="p-5 sm:p-6">
      <h2 className="text-xl font-bold text-slate-950">{t("admin.paymentAdmin.sendMoney")}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-600">{t("admin.paymentAdmin.sendMoneyHelp")}</p>
      <form className="mt-5 space-y-4" onSubmit={saveSettings}>
        <div className="grid gap-4 md:grid-cols-3">
          {paymentProviders.map((provider) => <label key={provider} className="block text-sm font-semibold text-slate-700">{paymentProviderLabels[provider]} {t("admin.paymentAdmin.sendMoneyNumber")}<input inputMode="tel" autoComplete="off" maxLength={40} className={inputClass} value={settings[provider].number} onChange={(event) => setSettings((current) => ({ ...current, [provider]: { ...current[provider], number: event.target.value } }))} placeholder="01XXXXXXXXX" /></label>)}
        </div>
        <Button type="submit" disabled={busy} className="bg-slate-950 text-white"><CreditCard className="mr-2 h-4 w-4" />{t("admin.paymentAdmin.saveNumbers")}</Button>
      </form>

      <div className="mt-6 border-t border-slate-200 pt-5">
        <h3 className="font-bold text-slate-900">{t("admin.paymentAdmin.qrTitle")}</h3>
        <p className="mt-1 text-sm text-slate-500">{t("admin.paymentAdmin.qrHelp")}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {paymentProviders.map((provider) => <div key={provider} className="rounded-xl border border-slate-200 p-4">
            <p className="font-semibold text-slate-900">{paymentProviderLabels[provider]}</p>
            {settings[provider].qrKey ? <Image src={`/api/payment-qr/${provider}?v=${encodeURIComponent(settings[provider].qrKey)}`} alt={t("admin.paymentAdmin.qrPreview", { provider: paymentProviderLabels[provider] })} width={144} height={144} className="mt-3 h-36 w-36 rounded-lg border border-slate-200 bg-white object-contain p-2" /> : <p className="mt-3 text-sm text-slate-500">{t("admin.paymentAdmin.noQr")}</p>}
            <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-cyan-300 bg-cyan-50 px-3 py-2 text-sm font-semibold text-cyan-900 hover:bg-cyan-100">
              {uploadingProvider === provider ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {t("admin.paymentAdmin.uploadQr")}
              <input type="file" accept="image/png,image/jpeg" disabled={uploadingProvider !== null} className="sr-only" onChange={(event) => { void uploadQr(provider, event.target.files?.[0]); event.currentTarget.value = "" }} />
            </label>
          </div>)}
        </div>
      </div>
    </Card>

    <Card className="p-5 sm:p-6">
      <h2 className="text-xl font-bold text-slate-950">{t("admin.paymentAdmin.sms")}</h2>
      <p className="mt-1 text-sm text-slate-500">{t("admin.paymentAdmin.smsWarning")}</p>
      <div className="mt-4 space-y-2">
        {smsReceipts.length ? smsReceipts.map((receipt) => <div key={receipt.transactionId} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm">
          <div><p className="font-semibold text-slate-900">{paymentProviderLabels[receipt.provider]} · <span className="font-mono">{receipt.transactionId}</span></p><p className="mt-1 text-slate-600">{receipt.matchedRequestId ? `${receipt.studentName} · ${receipt.courseTitle}` : t("admin.paymentAdmin.noMatchingRequest")} · {t("admin.paymentAdmin.smsSender")} {receipt.senderId}</p></div>
          <div className="text-right"><p className="font-bold text-slate-900">৳ {receipt.amount.toLocaleString(language === "bn" ? "bn-BD" : "en-US")}</p><p className="text-xs text-slate-500">{new Date(receipt.receivedAt).toLocaleString(language === "bn" ? "bn-BD" : "en-US")}</p></div>
        </div>) : <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-sm text-slate-500">{t("admin.paymentAdmin.emptyActive")}</p>}
      </div>
    </Card>

    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h2 className="text-xl font-bold text-slate-950">{t("admin.paymentAdmin.requests")}</h2></div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setShowArchived((visible) => !visible)}>{showArchived ? t("admin.paymentAdmin.active", { count: activeCount }) : t("admin.paymentAdmin.archived", { count: archivedCount })}</Button>
          <Button type="button" variant="outline" onClick={() => { setError(""); void load().catch(() => setError(t("admin.paymentAdmin.loadError"))) }}>{t("admin.paymentAdmin.refresh")}</Button>
        </div>
      </div>
      <div className="mt-5 space-y-3">
        {sortedRequests.length ? sortedRequests.map((item) => <article key={item.id} className="rounded-xl border border-slate-200 p-4">
          {duplicateTransactionIds.has(item.transactionId.trim().toUpperCase()) ? <p role="alert" className="mb-3 rounded-lg border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-800">{t("admin.paymentAdmin.duplicateWarning")}</p> : null}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-slate-950">{item.courseTitle}</h3><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${item.archivedAt ? "bg-slate-200 text-slate-700" : item.status === "pending" ? "bg-amber-100 text-amber-900" : item.status === "approved" ? "bg-emerald-100 text-emerald-900" : "bg-red-100 text-red-900"}`}>{item.archivedAt ? t("admin.paymentAdmin.status.archived") : t(`admin.paymentAdmin.status.${item.status}`)}</span></div><p className="mt-1 text-sm text-slate-600">{item.studentName} · {item.studentEmail || t("admin.paymentAdmin.noAccountEmail")}</p>{item.archivedAt ? <p className="mt-1 text-xs text-slate-500">{t("admin.paymentAdmin.archivedAt")} {new Date(item.archivedAt).toLocaleString(language === "bn" ? "bn-BD" : "en-US")}</p> : null}</div>
            <p className="text-lg font-black text-slate-950">৳ {item.amount.toLocaleString(language === "bn" ? "bn-BD" : "en-US")}</p>
          </div>
          <dl className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-slate-500">{t("admin.paymentAdmin.paymentMethod")}</dt><dd className="font-semibold text-slate-900">{paymentProviderLabels[item.provider]}</dd></div>
            {item.provider === "sslcommerz" ? <div><dt className="text-xs text-slate-500">{t("admin.paymentAdmin.gatewayVerification")}</dt><dd className={`font-semibold ${item.gatewayVerifiedAt ? "text-emerald-800" : "text-amber-800"}`}>{item.gatewayVerifiedAt ? `${t("admin.paymentAdmin.verified")}${item.gatewayPaymentChannel ? ` · ${item.gatewayPaymentChannel}` : ""}` : t("admin.paymentAdmin.waitingConfirmation")}</dd></div> : null}
            <div><dt className="text-xs text-slate-500">{t("admin.paymentAdmin.submitted")}</dt><dd className="font-semibold text-slate-900">{new Date(item.submittedAt).toLocaleString(language === "bn" ? "bn-BD" : "en-US")}</dd></div>
            {item.reviewedAt ? <div><dt className="text-xs text-slate-500">{t(item.status === "approved" ? "admin.paymentAdmin.approvedBy" : "admin.paymentAdmin.reviewedBy")}</dt><dd className="font-semibold text-slate-900">{item.reviewedByName || t("admin.paymentAdmin.formerAdmin")} · {new Date(item.reviewedAt).toLocaleString(language === "bn" ? "bn-BD" : "en-US")}</dd></div> : null}
            <div><dt className="text-xs text-slate-500">{t(item.provider === "sslcommerz" ? "admin.paymentAdmin.merchantTransaction" : "admin.paymentAdmin.transactionId")}</dt><dd className={`break-all font-mono font-semibold ${duplicateTransactionIds.has(item.transactionId.trim().toUpperCase()) ? "text-red-700" : "text-slate-900"}`}>{item.transactionId}</dd></div>
            {item.provider !== "sslcommerz" ? <div><dt className="text-xs text-slate-500">{t("admin.paymentAdmin.senderMobile")}</dt><dd className="font-semibold text-slate-900">{item.senderNumber || t("admin.paymentAdmin.noSenderNumber")}</dd></div> : null}
            <div><dt className="text-xs text-slate-500">{t("admin.paymentAdmin.reference", { reference: getCoursePaymentCode(item.courseId) })}</dt><dd className={`break-all font-mono font-bold ${item.reference.toUpperCase() === getCoursePaymentCode(item.courseId) ? "text-emerald-800" : "text-red-700"}`}>{item.reference}</dd></div>
          </dl>
          {!item.archivedAt ? <div className="mt-3 flex flex-wrap gap-2">
            {item.status === "pending" ? <><Button type="button" disabled={busy || duplicateTransactionIds.has(item.transactionId.trim().toUpperCase())} onClick={() => void review(item, "approved")} className="bg-emerald-700 text-white hover:bg-emerald-800"><Check className="mr-2 h-4 w-4" />{t("admin.paymentAdmin.approve")}</Button><Button type="button" disabled={busy} onClick={() => void review(item, "rejected")} variant="outline" className="border-red-200 text-red-700 hover:bg-red-50"><X className="mr-2 h-4 w-4" />{t("admin.paymentAdmin.reject")}</Button></> : null}
            <Button type="button" disabled={busy} onClick={() => void archive(item)} variant="outline" className="border-slate-300 text-slate-700"><Archive className="mr-2 h-4 w-4" />{t("admin.paymentAdmin.archive")}</Button>
          </div> : null}
        </article>) : <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{showArchived ? t("admin.paymentAdmin.emptyArchived") : t("admin.paymentAdmin.emptyActive")}</p>}
      </div>    </Card>
  </div>
}
