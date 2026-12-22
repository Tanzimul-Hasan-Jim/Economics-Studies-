"use client"

import Link from "next/link"
import { useState } from "react"
import Image from "next/image"
import { ArrowUpRight, Copy, ExternalLink, Mail, Phone } from "lucide-react"

import { useLanguage } from "@/components/language-provider"
import { SiteBrand } from "@/components/site-brand"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { developerProfile } from "@/lib/developer-profile"

const footerLinks = [
  ["footer.courses", "/courses"],
  ["footer.students", "/dashboard"],
]

const developerEmail = "mdtanzimulhasan100@gmail.com"
const developerPhone = "+8801540107646"

export function SiteFooter({ logoUrl = "", showDeveloperCredit = true }: { logoUrl?: string; showDeveloperCredit?: boolean }) {
  const { t, language } = useLanguage()
  const [copied, setCopied] = useState<"email" | "phone" | null>(null)
  const [copyFailed, setCopyFailed] = useState(false)
  const currentYear = new Date().getFullYear()

  async function copyContact(value: string, kind: "email" | "phone") {
    setCopyFailed(false)
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 2200)
    } catch {
      setCopied(null)
      setCopyFailed(true)
    }
  }

  return (
    <footer className="site-footer relative mt-8 overflow-hidden border-t border-slate-800 bg-[#101a2e] text-slate-200 dark:bg-[#0b1020]">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-6 lg:grid-cols-[1.3fr_0.7fr_0.7fr_0.8fr] lg:px-8">
        <div className="max-w-sm">
          <div className="mb-2"><SiteBrand logoUrl={logoUrl} variant="footer" showTagline={false} /></div>
          <p className="text-xs leading-5 text-slate-400">{t("footer.tagline")}</p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.8)]" />
            {t("footer.pace")}
          </div>
          <Link href="/courses" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-200 transition hover:text-white">
            {t("footer.explorePaths")} <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("footer.explore")}</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            {footerLinks.map(([label, href]) => (
              <li key={href}><Link href={href} className="transition hover:text-white">{t(label as "footer.courses")}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("footer.learning")}</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li><Link href="/dashboard/my-courses" className="transition hover:text-white">{t("footer.profileCourses")}</Link></li>
            <li><Link href="/dashboard/assignments" className="transition hover:text-white">{t("footer.assignments")}</Link></li>
            <li><Link href="/dashboard" className="transition hover:text-white">{t("footer.studentDashboard")}</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.16em] text-slate-400">{t("footer.account")}</h3>
          <ul className="space-y-2 text-xs text-slate-300">
            <li><Link href="/login" className="transition hover:text-white">{t("footer.signIn")}</Link></li>
            <li><Link href="/signup" className="transition hover:text-white">{t("footer.createAccount")}</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-3">
        <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-4 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>{t("footer.copyright", { year: currentYear })}</span>
          <span>{t("footer.pace")}</span>
          {showDeveloperCredit ? (
            <span className="inline-flex flex-wrap items-center gap-x-1">
              <span>{t("footer.developerCredit")}</span>
              <Dialog>
                <DialogTrigger asChild>
                  <button type="button" className="rounded-sm font-semibold text-[#D4AF57] underline-offset-4 transition hover:text-[#F1D58C] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101a2e]">
                    {developerProfile.name}
                  </button>
                </DialogTrigger>
                <DialogContent closeLabel={t("developer.close")} className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md gap-5 overflow-y-auto rounded-2xl border border-[#D4AF57]/35 bg-[#F8F7F4] p-5 text-[#0B1929] shadow-2xl dark:bg-[#111d2b] dark:text-slate-100 sm:p-6">
                  <DialogHeader className="pr-8 text-left">
                    <div className="flex items-center gap-3">
                  {developerProfile.photoPath ? (
                    <Image src={developerProfile.photoPath} alt={developerProfile.photoAlt} width={48} height={48} className="h-12 w-12 shrink-0 rounded-full object-cover" />
                  ) : (
                    <div role="img" aria-label={developerProfile.name} className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-[#D4AF57]/60 bg-[#D4AF57] font-serif text-lg font-black text-[#0B1929] shadow-sm">TH</div>
                  )}
                      <div className="min-w-0">
                        <DialogTitle className="break-words font-serif text-xl font-bold leading-tight text-[#0B1929] dark:text-white">{developerProfile.name}</DialogTitle>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{language === "bn" ? "Economics Studies-এর সহ-প্রতিষ্ঠাতা · BD Economics-এর ডিজাইনার ও ডেভেলপার" : developerProfile.roles.slice(0, 2).join(" · ")}</p>
                      </div>
                    </div>
                    <DialogDescription className="pt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{developerProfile.biography[language]}</DialogDescription>
                  </DialogHeader>

                  <div className="space-y-3">
                    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
                      <div className="min-w-0">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("developer.email")}</span>
                        <a href={`mailto:${developerEmail}`} className="block break-all text-sm font-medium text-[#0B1929] underline decoration-[#D4AF57]/70 underline-offset-2 hover:text-[#8B6818] dark:text-slate-100 dark:hover:text-[#F1D58C]">{developerEmail}</a>
                      </div>
                      <Button type="button" variant="outline" size="icon" aria-label={t("developer.copyEmail")} title={t("developer.copyEmail")} onClick={() => void copyContact(developerEmail, "email")} className="h-10 w-10 shrink-0 border-slate-300 text-slate-700 hover:border-[#D4AF57] hover:bg-[#D4AF57]/10 dark:border-slate-600 dark:text-slate-100">
                        <Copy aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-slate-700 dark:bg-slate-900">
                      <div className="min-w-0">
                        <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{t("developer.phone")}</span>
                        <a href={`tel:${developerPhone}`} className="block break-all text-sm font-medium text-[#0B1929] underline decoration-[#D4AF57]/70 underline-offset-2 hover:text-[#8B6818] dark:text-slate-100 dark:hover:text-[#F1D58C]">{developerPhone}</a>
                      </div>
                      <Button type="button" variant="outline" size="icon" aria-label={t("developer.copyPhone")} title={t("developer.copyPhone")} onClick={() => void copyContact(developerPhone, "phone")} className="h-10 w-10 shrink-0 border-slate-300 text-slate-700 hover:border-[#D4AF57] hover:bg-[#D4AF57]/10 dark:border-slate-600 dark:text-slate-100">
                        <Copy aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>
                    <p role="status" aria-live="polite" className="min-h-5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      {copyFailed ? t("developer.copyFailed") : copied ? t(copied === "email" ? "developer.emailCopied" : "developer.phoneCopied") : ""}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <Button asChild className="h-11 min-w-0 rounded-xl bg-[#0B1929] px-2 text-xs text-white hover:bg-slate-800 sm:px-3 sm:text-sm dark:bg-[#D4AF57] dark:text-[#0B1929] dark:hover:bg-[#E5C36E]">
                      <a href={`mailto:${developerEmail}`}><Mail aria-hidden="true" className="mr-1.5 h-4 w-4 shrink-0" />{t("developer.sendEmail")}</a>
                    </Button>
                    <Button asChild variant="outline" className="h-11 min-w-0 rounded-xl border-[#D4AF57]/70 px-2 text-xs text-[#0B1929] hover:bg-[#D4AF57]/10 sm:px-3 sm:text-sm dark:text-slate-100">
                      <a href={`tel:${developerPhone}`}><Phone aria-hidden="true" className="mr-1.5 h-4 w-4 shrink-0" />{t("developer.callMe")}</a>
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-[#8B6818] dark:text-[#F1D58C]">
                    <a href={developerProfile.facebookUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">
                      <ExternalLink aria-hidden="true" className="h-4 w-4" />Facebook
                    </a>
                    <a href={developerProfile.githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">
                      <ExternalLink aria-hidden="true" className="h-4 w-4" />GitHub
                    </a>
                    <Link href={developerProfile.profilePath} className="inline-flex min-h-10 items-center gap-1.5 rounded underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">
                      {language === "bn" ? "সম্পূর্ণ প্রোফাইল দেখুন" : "View Full Profile"}
                    </Link>
                  </div>
                </DialogContent>
              </Dialog>
              <Link href={developerProfile.profilePath} className="break-words font-semibold text-[#D4AF57] underline-offset-4 transition hover:text-[#F1D58C] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]">
                {language === "bn" ? "প্রোফাইল" : "View Profile"}
              </Link>
            </span>
          ) : null}
        </div>
      </div>
    </footer>
  )
}
