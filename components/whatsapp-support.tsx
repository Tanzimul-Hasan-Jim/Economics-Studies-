"use client"

import { useEffect, useState } from "react"
import { Headset, MessageCircle, Phone, X } from "lucide-react"
import { usePathname } from "next/navigation"

export function WhatsAppSupport() {
  const [whatsappUrl, setWhatsappUrl] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const isCourseDetail = /^\/courses\/[^/]+$/.test(pathname ?? "")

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

  let phoneNumber = ""
  try {
    const url = new URL(whatsappUrl)
    phoneNumber = url.hostname === "wa.me"
      ? url.pathname.replace(/\D/g, "")
      : (url.searchParams.get("phone") ?? "").replace(/\D/g, "")
  } catch {
    phoneNumber = ""
  }

  return (
    <>
      {isOpen ? <section aria-label="Customer care" className={`fixed ${isCourseDetail ? "bottom-36 sm:bottom-40" : "bottom-16 sm:bottom-20"} right-3 z-50 w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-950/20 sm:right-5 sm:p-5`}>
        <header className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-rose-500 text-white"><Headset className="h-7 w-7" /></span>
          <div className="min-w-0 flex-1"><p className="text-sm font-black leading-5 text-slate-900 sm:text-base">ক্যারিয়ার কাউন্সিলরের সাথে কথা বলুন</p><p className="mt-1 text-xs text-slate-500">প্রতিদিন সকাল ১০টা থেকে রাত ১০টা</p></div>
          <button type="button" onClick={() => setIsOpen(false)} aria-label="Close customer care" className="self-start rounded-full p-1 text-slate-500 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </header>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-sm font-bold text-slate-900 transition hover:bg-slate-200"><MessageCircle className="h-4 w-4 text-emerald-600" />WhatsApp</a>
          {phoneNumber ? <a href={`tel:+${phoneNumber}`} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"><Phone className="h-4 w-4" />কল করুন</a> : <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-3 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"><Phone className="h-4 w-4" />যোগাযোগ</a>}
        </div>
      </section> : null}
      <div className={`fixed ${isCourseDetail ? "bottom-20 sm:bottom-24" : "bottom-3 sm:bottom-5"} right-3 z-50 flex items-center gap-2 sm:right-5`}>
        <button type="button" onClick={() => setIsOpen((open) => !open)} aria-expanded={isOpen} aria-label="Customer care" title="Customer care" className="customer-care-button-enter inline-flex h-12 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-slate-900 shadow-lg ring-1 ring-slate-200 transition hover:bg-slate-50 sm:h-14 sm:px-5 sm:text-base"><Headset className="h-5 w-5 text-emerald-700" />কাস্টমার কেয়ার</button>
      </div>
    </>
  )
}
