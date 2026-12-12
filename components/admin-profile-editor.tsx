"use client"

import { useEffect, useState } from "react"
import { LoaderCircle, Upload, UserRound } from "lucide-react"
import Link from "next/link"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ChannelLogoEditor } from "@/components/channel-logo-editor"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"

type SessionData = { authenticated: boolean; user?: { name: string; email: string; role: "STUDENT" | "ADMIN"; profileImage?: string | null } }

export function ProfileEditor() {
  const { t } = useLanguage()
  const feedback = useOperationFeedback()
  const [profile, setProfile] = useState<SessionData["user"] | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: SessionData) => setProfile(data.user ?? null))
      .catch(() => setError(t("admin.profile.loadError")))
  }, [t])

  async function uploadProfileImage(file?: File) {
    if (!file) return
    setUploading(true)
    setError("")
    setNotice("")
    try {
      const form = new FormData()
      form.set("file", file)
      const response = await fetch("/api/auth/profile", { method: "POST", body: form })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || t("admin.profile.uploadError"))
      setProfile((current) => current ? { ...current, profileImage: result.profileImage } : current)
      window.dispatchEvent(new Event("profile-picture-updated"))
      setNotice(t("admin.profile.uploaded"))
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.profile.uploadError"))
      feedback.showError(cause, { fallback: t("admin.profile.uploadError") })
    } finally {
      setUploading(false)
    }
  }

  async function removeProfileImage() {
    setUploading(true)
    setError("")
    setNotice("")
    try {
      const response = await fetch("/api/auth/profile", { method: "DELETE" })
      if (!response.ok) throw new Error(t("admin.profile.removeError"))
      setProfile((current) => current ? { ...current, profileImage: null } : current)
      window.dispatchEvent(new Event("profile-picture-updated"))
      setNotice(t("admin.profile.removed"))
      feedback.showSuccess()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.profile.removeError"))
      feedback.showError(cause, { fallback: t("admin.profile.removeError") })
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <Card className="max-w-3xl space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-slate-950">{t("admin.profile.pictureTitle")}</h2>
        <p className="mt-1 text-sm text-slate-600">{t("admin.profile.pictureDescription")}</p>
        {profile?.role === "ADMIN" ? <p className="mt-2 text-sm text-cyan-900">{t("admin.profile.logoHelp")} <Link href="/admin" className="font-semibold underline underline-offset-2">{t("admin.profile.landingLogoPath")}</Link>, {t("admin.about.save")}</p> : null}
      </div>
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="h-20 w-20 ring-2 ring-cyan-100">
          <AvatarImage src={profile?.profileImage ?? undefined} alt={profile?.name ? `${profile.name} ${t("admin.profile.alt")}` : t("admin.profile.alt")} />
          <AvatarFallback className="site-brand-gradient text-xl font-bold text-white"><UserRound aria-hidden="true" size={24} /></AvatarFallback>
        </Avatar>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-800">
            {uploading ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Upload aria-hidden="true" size={16} />}
            {uploading ? t("admin.profile.uploading") : t("admin.profile.upload")}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} className="sr-only" onChange={(event) => { void uploadProfileImage(event.target.files?.[0]); event.currentTarget.value = "" }} />
          </label>
          {profile?.profileImage ? <Button type="button" variant="outline" disabled={uploading} onClick={() => void removeProfileImage()}>{t("admin.profile.remove")}</Button> : null}
        </div>
      </div>
      {profile ? <p className="text-sm text-slate-500">{profile.name} · {profile.email}</p> : null}
    </Card>
      {profile?.role === "ADMIN" ? <ChannelLogoEditor /> : null}
    </>
  )
}
