import "server-only"

import en from "@/lib/i18n/messages/en"
import bn from "@/lib/i18n/messages/bn"
import type { Language } from "@/lib/i18n/types"

type MessageKey = keyof typeof en

export function createServerTranslator(language: Language) {
  return (key: MessageKey, values: Record<string, string | number> = {}) => {
    const message: string = language === "bn" ? bn[key] : en[key]
    return message.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name] ?? `{{${name}}}`))
  }
}
