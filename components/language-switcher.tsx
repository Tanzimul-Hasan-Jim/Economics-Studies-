"use client"

import { useLanguage } from "@/components/language-provider"

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage()
  return (
    <div role="group" aria-label={t("language.label")} className="inline-flex items-center rounded-full border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <button type="button" onClick={() => setLanguage("en")} aria-pressed={language === "en"} className={`min-h-8 rounded-full px-2.5 text-xs font-bold transition max-[430px]:px-1.5 max-[430px]:text-[11px] ${language === "en" ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>EN</button>
      <button type="button" onClick={() => setLanguage("bn")} aria-pressed={language === "bn"} className={`min-h-8 rounded-full px-2.5 text-xs font-bold transition max-[430px]:px-1.5 max-[430px]:text-[11px] ${language === "bn" ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>{"\u09ac\u09be\u0982\u09b2\u09be"}</button>
    </div>
  )
}
