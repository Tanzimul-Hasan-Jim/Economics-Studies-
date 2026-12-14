"use client"

import { useState } from "react"
import { Share2, Check } from "lucide-react"

export function ShareProfileButton({ title, label, copiedLabel, errorLabel }: { title: string; label: string; copiedLabel: string; errorLabel: string }) {
  const [status, setStatus] = useState<"idle" | "copied" | "error">("idle")
  async function share() {
    const url = window.location.href
    try {
      if (navigator.share) await navigator.share({ title, url })
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url)
      else {
        const input = document.createElement("textarea")
        input.value = url
        input.setAttribute("readonly", "")
        input.style.position = "fixed"
        input.style.opacity = "0"
        document.body.append(input)
        input.select()
        const success = document.execCommand("copy")
        input.remove()
        if (!success) throw new Error("clipboard unavailable")
      }
      setStatus("copied")
      window.setTimeout(() => setStatus("idle"), 2400)
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return
      setStatus("error")
    }
  }
  return <button type="button" onClick={() => void share()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-500 px-4 font-semibold text-slate-800 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-amber-100 dark:hover:bg-slate-800" aria-live="polite">{status === "copied" ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}{status === "copied" ? copiedLabel : status === "error" ? errorLabel : label}</button>
}
