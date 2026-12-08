"use client"

import { useEffect, useState } from "react"
import { PhoneCall } from "lucide-react"
import { usePathname } from "next/navigation"

export function WhatsAppSupport() {
  const [whatsappUrl, setWhatsappUrl] = useState("")
  const pathname = usePathname()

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

  if (!whatsappUrl) return null

  return <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" aria-label="Contact support on WhatsApp" title="Contact Support" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-emerald-700 shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 max-[430px]:h-9 max-[430px]:w-9 max-[360px]:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-300 dark:hover:bg-slate-700"><PhoneCall aria-hidden="true" className="h-4 w-4" /></a>
}
