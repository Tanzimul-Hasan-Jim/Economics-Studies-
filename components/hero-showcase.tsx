"use client"

import Image from "next/image"
import { CalendarDays, GraduationCap, Megaphone, Sparkles } from "lucide-react"
import { useEffect, useState } from "react"

import { useLanguage } from "@/components/language-provider"
import { getDistinctShowcaseItems, getVisibleShowcaseItems, type HeroShowcaseItem, type ShowcaseCategory } from "@/lib/landing-page"

const categoryLabels: Record<ShowcaseCategory, { en: string; bn: string; icon: typeof Sparkles }> = {
  "course-highlight": { en: "Course Highlights", bn: "কোর্সের বিশেষত্ব", icon: Sparkles },
  "upcoming-class": { en: "Upcoming Classes", bn: "আসন্ন ক্লাস", icon: CalendarDays },
  "learning-benefit": { en: "Learning Benefits", bn: "শেখার সুবিধা", icon: GraduationCap },
  "important-update": { en: "Important Updates", bn: "গুরুত্বপূর্ণ আপডেট", icon: Megaphone },
}

function RotatingPanel({ items, interval, language, side }: { items: HeroShowcaseItem[]; interval: number; language: "en" | "bn"; side: "left" | "right" }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    setIndex(0)
    if (items.length < 2) return
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % items.length), interval * 1000)
    return () => window.clearInterval(timer)
  }, [items, interval])
  if (!items.length) return null
  const item = items[index % items.length]
  const category = categoryLabels[item.category]
  const Icon = category.icon
  const panelColors = side === "left" ? "border-violet-400/80 from-blue-950/95 via-indigo-950/90 to-cyan-950/90 shadow-violet-500/20" : "border-emerald-400/80 from-emerald-950/95 via-teal-950/90 to-cyan-950/90 shadow-emerald-500/20"
  return (
    <article aria-label={category[language]} aria-roledescription="slide" className={`relative isolate flex min-h-[18rem] flex-col justify-between overflow-hidden rounded-[1.5rem] border-2 bg-gradient-to-br p-5 text-white shadow-xl transition-colors sm:min-h-[19.25rem] sm:p-6 ${panelColors}`}>
      {item.imageUrl ? <Image src={item.imageUrl} alt="" fill sizes="(max-width: 1024px) 90vw, 28vw" className="z-0 object-cover opacity-35" /> : null}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(circle_at_85%_20%,rgba(34,211,238,0.25),transparent_38%),linear-gradient(120deg,rgba(2,6,23,0.15),rgba(2,6,23,0.62))]" />
      <div aria-hidden="true" className="pointer-events-none absolute right-3 top-12 z-0 flex h-36 w-36 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/[0.13] shadow-[0_0_55px_rgba(34,211,238,0.18)] sm:right-5 sm:top-10 sm:h-44 sm:w-44">
        <Icon className="h-24 w-24 stroke-[1.15] sm:h-28 sm:w-28" />
      </div>
      <div className="relative z-10 flex items-start justify-between gap-3">
        <span className="inline-flex max-w-[80%] items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold backdrop-blur"><Icon aria-hidden="true" className="h-4 w-4 shrink-0" />{category[language]}</span>
        <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-bold tabular-nums">{String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</span>
      </div>
      <div key={item.id} className="relative z-10 max-w-[92%] animate-in fade-in duration-500">
        <h2 className="text-xl font-black leading-tight tracking-tight sm:text-2xl">{item.title[language]}</h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-200">{item.description[language]}</p>
      </div>
      <div className="relative z-10 flex items-center justify-between" aria-hidden="true">
        <div className="flex gap-1.5">{items.map((entry, dot) => <span key={entry.id} className={`h-2 w-2 rounded-full border border-white/70 ${dot === index ? "bg-white" : "bg-transparent"}`} />)}</div>
        <span className="text-xs font-semibold text-white/65">{side === "left" ? "01" : "02"}</span>
      </div>
    </article>
  )
}

export function HeroShowcase({ showcase }: { showcase: { items: HeroShowcaseItem[]; leftIntervalSeconds: number; rightIntervalSeconds: number } }) {
  const { language } = useLanguage()
  const now = new Date()
  const available = getDistinctShowcaseItems(getVisibleShowcaseItems(showcase.items, "left", now), getVisibleShowcaseItems(showcase.items, "right", now))
  return <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7 lg:gap-4">
    <RotatingPanel items={available.left} interval={showcase.leftIntervalSeconds} language={language} side="left" />
    <RotatingPanel items={available.right} interval={showcase.rightIntervalSeconds} language={language} side="right" />
  </div>
}
