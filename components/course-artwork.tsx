"use client"

import { Atom, ChartNoAxesCombined, Globe2, Landmark, Dumbbell, type LucideIcon } from "lucide-react"
import Image from "next/image"
import type { ManagedCourse } from "@/lib/course-store"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"
import { versionCourseArtworkUrl } from "@/lib/course-artwork-url"

const courseThemes: { match: RegExp; gradient: string; icon: LucideIcon; motif: string }[] = [
  { match: /\bssc\b/i, gradient: "from-cyan-950 via-blue-900 to-indigo-950", icon: Atom, motif: "SSC · ECONOMICS" },
  { match: /\bhsc\b/i, gradient: "from-emerald-950 via-teal-900 to-slate-950", icon: ChartNoAxesCombined, motif: "HSC · ECONOMICS" },
  { match: /honours/i, gradient: "from-violet-950 via-indigo-900 to-slate-950", icon: Globe2, motif: "HONOURS · ECONOMICS" },
  { match: /masters/i, gradient: "from-amber-950 via-orange-900 to-slate-950", icon: Landmark, motif: "MASTERS · ECONOMICS" },
  { match: /fitness|fittness|gym|health/i, gradient: "from-lime-950 via-green-900 to-slate-950", icon: Dumbbell, motif: "BODY / MIND" },
  { match: /research|econometric|data|analytics/i, gradient: "from-rose-950 via-fuchsia-900 to-slate-950", icon: ChartNoAxesCombined, motif: "SIGNAL / INSIGHT" },
  { match: /international|trade|global/i, gradient: "from-sky-950 via-blue-900 to-indigo-950", icon: Globe2, motif: "BORDERS / MARKETS" },
  { match: /development|public|policy/i, gradient: "from-amber-950 via-orange-900 to-slate-950", icon: Landmark, motif: "PEOPLE / PROGRESS" },
  { match: /macro|micro|economic/i, gradient: "from-violet-950 via-indigo-900 to-slate-950", icon: Atom, motif: "SYSTEMS / CHOICES" },
]

function getImageSource(image: string) {
  if (!image || /placeholder\.(?:svg|jpe?g|png)$/i.test(image)) return null
  return googleDriveImageUrlFromShareLink(image) ?? (/drive\.google\.com/i.test(image) ? null : image)
}

export function CourseArtwork({ course, className = "", compact = false }: { course: Pick<ManagedCourse, "title" | "category" | "image" | "artworkVersion">; className?: string; compact?: boolean }) {
  const theme = courseThemes.find(({ match }) => match.test(`${course.title} ${course.category}`)) ?? courseThemes[8]
  const Icon = theme.icon
  const image = getImageSource(versionCourseArtworkUrl(course.image, course.artworkVersion))
  const aspectClass = compact ? "aspect-[1.62/1] sm:aspect-[1.9/1]" : "aspect-video"
  const compactMinHeight = compact ? "min-h-0" : "min-h-36"

  // Preserve the full YouTube thumbnail artwork (including any baked-in text).
  // A blurred copy fills any letterbox area without stretching or cutting it off.
  if (image) {
    return (
      <div className={`group/course relative isolate ${aspectClass} min-w-0 overflow-hidden bg-slate-950 ${className}`} aria-hidden="true">
        <Image src={image} alt="" fill unoptimized sizes="(max-width: 768px) 100vw, 33vw" className="scale-110 object-cover opacity-55 blur-2xl" onError={(event) => { event.currentTarget.hidden = true }} />
        <div className="absolute inset-0 bg-slate-950/20" />
        <Image src={image} alt="" fill unoptimized sizes="(max-width: 768px) 100vw, 33vw" className="z-10 object-contain drop-shadow-xl" />
      </div>
    )
  }

  return (
    <div className={`site-course-artwork-gradient relative isolate flex ${aspectClass} ${compactMinHeight} items-end overflow-hidden ${className}`} aria-hidden="true">
      <div className="pointer-events-none absolute inset-0 z-0 opacity-30 [background-image:linear-gradient(rgba(255,255,255,0.12)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:28px_28px]" />
      <div className="pointer-events-none absolute -right-10 -top-20 z-0 h-56 w-56 rounded-full border border-white/20 bg-white/10 blur-[1px]" />
      <div className="pointer-events-none absolute -right-2 top-8 z-0 h-40 w-40 rounded-full border border-white/20" />
      <div className="pointer-events-none absolute -right-8 top-14 z-0 h-48 w-48 rounded-full border border-white/10" />
      <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-0 h-full w-full opacity-35" viewBox="0 0 360 180" fill="none">
        <path d="M-12 142C45 142 47 121 88 122s50-43 89-43 47 24 83-1S317 20 376 36" stroke="white" strokeWidth="1.5" />
        <path d="M-12 158C45 158 54 145 94 146s48-42 87-42 50 25 86-1 52-56 109-38" stroke="white" strokeWidth="1.5" />
      </svg>
      <div className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-slate-950/5" />
      <div className="relative z-10 flex min-w-0 items-end gap-3 p-4 sm:p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-cyan-100 shadow-lg backdrop-blur-sm">
          <Icon size={22} strokeWidth={1.5} />
        </span>
        <span className="min-w-0">
          <span className="block text-[10px] font-bold tracking-[0.18em] text-cyan-100/90">{theme.motif}</span>
          <strong className="mt-1 block line-clamp-2 text-sm font-extrabold leading-5 text-white sm:text-base">{course.title}</strong>
          <span className="mt-1 block text-xs font-medium text-slate-300">{course.category}</span>
        </span>
      </div>
    </div>
  )
}
