"use client"

import Link from "next/link"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { FormEvent, useEffect, useState } from "react"
import { ArrowRight, UserRound, Upload, X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLanguage } from "@/components/language-provider"
import { useOperationFeedback } from "@/components/operation-feedback"
import { apiOperationError } from "@/lib/api-error"

export default function SignupPage() {
  const { t } = useLanguage()
  const feedback = useOperationFeedback()
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phoneNumber, setPhoneNumber] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [profilePicture, setProfilePicture] = useState<File | null>(null)
  const [profilePreview, setProfilePreview] = useState("")
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!profilePicture) {
      setProfilePreview("")
      return
    }
    const previewUrl = URL.createObjectURL(profilePicture)
    setProfilePreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [profilePicture])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError("")

    if (password !== confirmPassword) {
      setError(t("auth.passwordsMismatch"))
      feedback.showError(t("auth.passwordsMismatch"), { issues: [{ field: "confirm-password", fieldLabel: t("auth.confirmPassword"), message: t("auth.passwordsMismatch") }] })
      return
    }

    setIsSubmitting(true)

    try {
      let response: Response
      if (profilePicture) {
        const form = new FormData()
        form.set("name", name)
        form.set("email", email)
        form.set("phoneNumber", phoneNumber)
        form.set("password", password)
        form.set("profileImage", profilePicture)
        response = await fetch("/api/auth/register", { method: "POST", body: form })
      } else {
        response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, phoneNumber, password }),
        })
      }

      const result = await response.json() as { error?: string; issues?: unknown; user: { name: string } }
      if (!response.ok) {
        throw apiOperationError(result.error || t("auth.signupFailed"), { issues: result.issues })
      }

      toast.success(t("auth.accountCreated").replace("{{name}}", result.user.name), {
        description: t("auth.accountCreatedDescription"),
      })
      router.push("/login")
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.signupFailed"))
      feedback.showError(err, { fallback: t("auth.signupFailed") })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-12rem)] items-center justify-center bg-slate-50 px-4 py-12">
      <Card className="w-full max-w-md border-slate-200 shadow-sm">
        <CardHeader className="space-y-2">
          <div className="mb-2 inline-flex h-12 w-12 items-center justify-center rounded-full bg-cyan-100 text-cyan-800">
            <UserRound className="h-5 w-5" />
          </div>
          <CardTitle className="text-2xl font-bold">{t("auth.createAccountTitle")}</CardTitle>
          <CardDescription>{t("auth.signupDescription")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="name">{t("auth.fullName")}</Label>
              <Input
                id="name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={t("auth.yourName")}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="signup-email">{t("auth.email")}</Label>
              <Input
                id="signup-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="signup-phone">{t("auth.mobileNumber")}</Label>
              <Input
                id="signup-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="01XXXXXXXXX"
                maxLength={24}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="signup-profile-picture">{t("auth.profilePicture")}</Label>
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3">
                {profilePreview ? <Image src={profilePreview} alt="Profile picture preview" width={48} height={48} unoptimized className="h-12 w-12 rounded-full object-cover" /> : <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserRound aria-hidden="true" size={20} /></span>}
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
                  <Upload aria-hidden="true" size={16} />{profilePicture ? profilePicture.name : t("auth.chooseImage")}
                  <input id="signup-profile-picture" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => setProfilePicture(event.target.files?.[0] ?? null)} />
                </label>
                {profilePicture ? <button type="button" aria-label={t("auth.removeImage")} onClick={() => setProfilePicture(null)} className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X aria-hidden="true" size={16} /></button> : null}
              </div>
              <p className="text-xs text-slate-500">{t("auth.maxImageSize")}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="signup-password">{t("auth.password")}</Label>
              <Input
                id="signup-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("auth.createPassword")}
                minLength={10}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">{t("auth.confirmPassword")}</Label>
              <Input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder={t("auth.reenterPassword")}
                minLength={6}
                required
              />
            </div>

            {error ? (
              <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
            ) : null}

            <Button type="submit" className="w-full rounded-full bg-cyan-300 text-slate-950 hover:bg-cyan-200" disabled={isSubmitting}>
              {isSubmitting ? t("auth.creatingAccount") : t("auth.createOne")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            {t("auth.alreadyHaveAccount")} {" "}
            <Link href="/login" className="font-semibold text-slate-900 hover:underline">
              {t("auth.signIn")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
