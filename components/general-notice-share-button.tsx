"use client"

import { Share2 } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { useLanguage } from "@/components/language-provider"

export function GeneralNoticeShareButton() {
  const { t } = useLanguage()
  const [copied, setCopied] = useState(false)
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: document.title, url: window.location.href })
      else {
        await navigator.clipboard.writeText(window.location.href)
        setCopied(true)
        window.setTimeout(() => setCopied(false), 2500)
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return
      try { await navigator.clipboard.writeText(window.location.href); setCopied(true); window.setTimeout(() => setCopied(false), 2500) }
      catch { /* The browser can deny clipboard access on non-secure contexts. */ }
    }
  }
  return <Button variant="outline" className="min-h-11" onClick={share}><Share2 className="h-4 w-4" />{copied ? t("noticeBoard.shareCopied") : t("noticeBoard.share")}</Button>
}
