"use client"

import { useEffect, useState } from "react"
import { Headset, PhoneCall } from "lucide-react"
import { usePathname } from "next/navigation"
import { useLanguage } from "@/components/language-provider"

export function WhatsAppSupport({ variant = "icon" }: { variant?: "icon" | "card" }) {
  const [whatsappUrl, setWhatsappUrl] = useState("")
  const pathname = usePathname()
  const { t } = useLanguage()

  useEffect(() => {
    let active = true
    const loadSettings = async () => {
      try {
        const response = await fetch("/api/support", { cache: "no-store" })
        if (!response.ok) throw new Error("Unable to load WhatsApp support settings.")
        const result: unknown = await response.json()
        if (!result || typeof result !== "object" || !("whatsappUrl" in result) || typeof result.whatsappUrl !== "string") {
          throw new Error("WhatsApp support settings are invalid.")
        }
        if (active) setWhatsappUrl(result.whatsappUrl)
      } catch (cause) {
        console.error("WhatsApp support button could not be loaded.", cause)
      }
    }
    const refresh = () => { void loadSettings() }
    window.addEventListener("whatsapp-support-settings-updated", refresh)
    void loadSettings()
    return () => {
      active = false
      window.removeEventListener("whatsapp-support-settings-updated", refresh)
    }
  }, [pathname])

  if (variant === "card") {
    const label = `${t("drawer.needHelp")} ${t("drawer.contactSupportTeam")}`
    const content = <><Headset aria-hidden="true" className="h-5 w-5" /><span aria-hidden="true"><span className="site-header__drawer-support-title">{t("drawer.needHelp")}</span><span className="site-header__drawer-support-subtitle">{t("drawer.contactSupportTeam")}</span></span><PhoneCall aria-hidden="true" className="site-header__drawer-support-arrow h-4 w-4" /></>
    return whatsappUrl
      ? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label={label} className="site-header__drawer-support-action">{content}</a>
      : <div role="group" aria-label={label} className="site-header__drawer-support-action site-header__drawer-support-action--disabled">{content}</div>
  }

  if (!whatsappUrl) return null

  return <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Contact support on WhatsApp" title="Contact Support" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-emerald-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 max-[430px]:h-9 max-[430px]:w-9 max-[360px]:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300 dark:hover:bg-slate-700"><PhoneCall aria-hidden="true" className="h-4 w-4" /></a>
}
