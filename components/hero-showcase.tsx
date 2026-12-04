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

function RotatingPanel({ items, interval, autoRotate, language, side }: { items: HeroShowcaseItem[]; interval: number; autoRotate: boolean; language: "en" | "bn"; side: "left" | "right" }) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    setIndex(0)
    if (!autoRotate || items.length < 2) return
    let timer: number | undefined
    const firstChangeDelay = interval * 1000 * (side === "left" ? 1 : 1.37)
    const firstChange = window.setTimeout(() => {
      setIndex((value) => (value + 1) % items.length)
      timer = window.setInterval(() => setIndex((value) => (value + 1) % items.length), interval * 1000)
    }, firstChangeDelay)
    return () => {
      window.clearTimeout(firstChange)
      if (timer !== undefined) window.clearInterval(timer)
    }
  }, [autoRotate, items, interval, side])
  if (!items.length) return null
  const item = items[index % items.length]
  const panelColors = side === "left" ? "border-violet-400/80 from-blue-950/95 via-indigo-950/90 to-cyan-950/90 shadow-violet-500/20" : "border-emerald-400/80 from-emerald-950/95 via-teal-950/90 to-cyan-950/90 shadow-emerald-500/20"

  if (item.type === "image") {
    return <article data-slide-id={item.id} data-slide-type="image" className={`relative isolate h-full w-full min-w-0 min-h-[18rem] overflow-hidden rounded-[1.5rem] border-2 bg-slate-900 shadow-xl sm:min-h-[19.25rem] ${panelColors}`}>
      <div key={item.id} className="absolute inset-0 animate-in fade-in duration-700">
        <Image src={item.imageUrl} alt="" fill priority sizes="(max-width: 1024px) 90vw, 28vw" className="object-cover object-center" />
      </div>
    </article>
  }

  const category = categoryLabels[item.category]
  const Icon = category.icon
  return <article data-slide-id={item.id} data-slide-type="text" className={`relative isolate flex h-full w-full min-w-0 min-h-[18rem] flex-col justify-between overflow-hidden rounded-[1.5rem] border-2 bg-gradient-to-br p-5 text-white shadow-xl sm:min-h-[19.25rem] sm:p-6 ${panelColors}`}>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_85%_20%,rgba(34,211,238,0.25),transparent_38%),linear-gradient(120deg,rgba(2,6,23,0.15),rgba(2,6,23,0.62))]" />
    <div key={item.id} className="relative z-10 flex h-full min-h-[15rem] animate-in fade-in duration-700 flex-col justify-between">
      <span className="inline-flex w-fit max-w-[90%] items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold backdrop-blur"><Icon aria-hidden="true" className="h-4 w-4 shrink-0" />{category[language]}</span>
      <div className="max-w-[92%]">
        <h2 className="text-xl font-black leading-tight tracking-tight sm:text-2xl">{item.title[language]}</h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-200">{item.description[language]}</p>
      </div>
    </div>
  </article>
}

export function HeroShowcase({ showcase, preview = false }: { showcase: { items: HeroShowcaseItem[]; leftIntervalSeconds: number; rightIntervalSeconds: number; leftAutoRotate: boolean; rightAutoRotate: boolean }; preview?: boolean }) {
  const { language } = useLanguage()
  const now = new Date()
  const visible = (side: "left" | "right") => preview
    ? showcase.items.filter((item) => (item.panel === side || item.panel === "both") && (item.type === "image" ? Boolean(item.imageUrl) : Boolean(item.title[language].trim() && item.description[language].trim()))).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    : getVisibleShowcaseItems(showcase.items, side, now)
  const available = getDistinctShowcaseItems(visible("left"), visible("right"))
  return <div className="hero-showcase-grid">
    <RotatingPanel items={available.left} interval={showcase.leftIntervalSeconds} autoRotate={showcase.leftAutoRotate} language={language} side="left" />
    <RotatingPanel items={available.right} interval={showcase.rightIntervalSeconds} autoRotate={showcase.rightAutoRotate} language={language} side="right" />
  </div>
}
