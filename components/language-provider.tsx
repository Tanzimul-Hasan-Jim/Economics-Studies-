"use client"

import { createContext, useCallback, useContext, useMemo, useState } from "react"
import type { Language } from "@/lib/i18n/types"
import en from "@/lib/i18n/messages/en"
import bn from "@/lib/i18n/messages/bn"

type MessageKey = keyof typeof en
type MessageValues = Record<string, string | number>
type LanguageContextValue = { language: Language; setLanguage: (language: Language) => void; t: (key: MessageKey, values?: MessageValues) => string }
const LanguageContext = createContext<LanguageContextValue | null>(null)

export function LanguageProvider({ children, initialLanguage }: { children: React.ReactNode; initialLanguage: Language }) {
  const [language, updateLanguage] = useState(initialLanguage)
  const setLanguage = useCallback((next: Language) => {
    updateLanguage(next)
    document.documentElement.lang = next
    document.cookie = `economics-language=${next}; Path=/; Max-Age=31536000; SameSite=Lax`
  }, [])
  const value = useMemo<LanguageContextValue>(() => ({
    language,
    setLanguage,
    t: (key, values) => {
      const message: string = language === "bn" ? bn[key] : en[key]
      return message.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values?.[name] ?? `{{${name}}}`))
    },
  }), [language, setLanguage])
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error("useLanguage must be used within LanguageProvider")
  return context
}
