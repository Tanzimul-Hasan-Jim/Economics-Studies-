"use client"

import { useEffect, useState } from "react"
import { LoaderCircle, Upload, UserRound } from "lucide-react"
import Link from "next/link"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { ChannelLogoEditor } from "@/components/channel-logo-editor"

type SessionData = { authenticated: boolean; user?: { name: string; email: string; role: "STUDENT" | "ADMIN"; profileImage?: string | null } }

export function ProfileEditor() {
  const [profile, setProfile] = useState<SessionData["user"] | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  useEffect(() => {
    fetch("/api/auth/session", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: SessionData) => setProfile(data.user ?? null))
      .catch(() => setError("Unable to load your profile."))
  }, [])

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
      if (!response.ok) throw new Error(result.error || "Profile picture upload failed.")
      setProfile((current) => current ? { ...current, profileImage: result.profileImage } : current)
      window.dispatchEvent(new Event("profile-picture-updated"))
      setNotice("Profile picture uploaded and saved.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Profile picture upload failed.")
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
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to remove profile picture.")
      setProfile((current) => current ? { ...current, profileImage: null } : current)
      window.dispatchEvent(new Event("profile-picture-updated"))
      setNotice("Profile picture removed.")
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to remove profile picture.")
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <Card className="max-w-3xl space-y-5 p-5 sm:p-6">
      <div>
        <h2 className="text-xl font-bold text-slate-950">Profile picture</h2>
        <p className="mt-1 text-sm text-slate-600">This picture appears beside your name in the site header. It does not change the shared site logo. JPG, PNG, or WebP up to 5 MB.</p>
        {profile?.role === "ADMIN" ? <p className="mt-2 text-sm text-cyan-900">To change the logo visitors see, open <Link href="/admin" className="font-semibold underline underline-offset-2">Admin → Landing page → Site logo</Link>, upload it, then save and publish.</p> : null}
      </div>
      {error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{notice}</div> : null}
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="h-20 w-20 ring-2 ring-cyan-100">
          <AvatarImage src={profile?.profileImage ?? undefined} alt={profile?.name ? `${profile.name} profile picture` : "Profile picture"} />
          <AvatarFallback className="site-brand-gradient text-xl font-bold text-white"><UserRound aria-hidden="true" size={24} /></AvatarFallback>
        </Avatar>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-800">
            {uploading ? <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Upload aria-hidden="true" size={16} />}
            {uploading ? "Uploading..." : "Upload profile picture"}
            <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} className="sr-only" onChange={(event) => { void uploadProfileImage(event.target.files?.[0]); event.currentTarget.value = "" }} />
          </label>
          {profile?.profileImage ? <Button type="button" variant="outline" disabled={uploading} onClick={() => void removeProfileImage()}>Remove picture</Button> : null}
        </div>
      </div>
      {profile ? <p className="text-sm text-slate-500">{profile.name} · {profile.email}</p> : null}
    </Card>
      {profile?.role === "ADMIN" ? <ChannelLogoEditor /> : null}
    </>
  )
}
