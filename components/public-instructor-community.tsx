"use client"

import Image from "next/image"
import Link from "next/link"
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type TouchEvent } from "react"
import { ArrowDownRight, ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, Facebook, Linkedin, Mail, MessageCircle, Pause, Play, UsersRound, Youtube } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import type { FacebookCommunityEntry, InstructorProfile } from "@/lib/public-community"
import { featuredFacebookPage } from "@/lib/public-community"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"

type Copy = { instructorsIntroEn: string; instructorsIntroBn: string; facebookIntroEn: string; facebookIntroBn: string; autoPlay: boolean; intervalSeconds: number }

function SafeImage({ src, alt, className, fallbackText }: { src: string; alt: string; className: string; fallbackText: string }) {
  const [unavailable, setUnavailable] = useState(false)
  useEffect(() => setUnavailable(false), [src])
  const imageSrc = googleDriveImageUrlFromShareLink(src) ?? src
  if (!src || unavailable) return <div role="img" aria-label={`${alt}. ${fallbackText}`} className={`absolute inset-0 flex flex-col items-center justify-center gap-3 overflow-hidden bg-[radial-gradient(ellipse_at_50%_25%,rgba(212,175,87,0.2),transparent_55%),linear-gradient(145deg,#0a192b,#101e31_58%,#33260f)] px-5 text-center text-amber-200 ${className}`}><span aria-hidden="true" className="grid h-20 w-20 place-items-center rounded-full border border-amber-300/40 bg-white/[0.06] shadow-inner shadow-amber-100/10"><UsersRound className="h-10 w-10" /></span><span className="max-w-xs text-sm font-semibold text-white">{alt}</span><span className="text-xs text-slate-300">{fallbackText}</span></div>
  return <Image unoptimized src={imageSrc} alt={alt} fill sizes="(max-width: 768px) 92vw, 38vw" onError={() => setUnavailable(true)} className={className} />
}

function InstructorSection({ instructors, copy }: { instructors: InstructorProfile[]; copy: Copy }) {
  const { language } = useLanguage()
  const bn = language === "bn"
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(copy.autoPlay)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [inViewport, setInViewport] = useState(false)
  const [tabVisible, setTabVisible] = useState(true)
  const sectionRef = useRef<HTMLElement>(null)
  const touchStart = useRef<number | null>(null)
  const [reducedMotion, setReducedMotion] = useState(false)
  const multiple = instructors.length > 1
  const active = instructors[index] ?? instructors[0]
  const t = (en: string, bnText: string) => bn ? bnText : en

  useEffect(() => {
    if (!sectionRef.current || typeof IntersectionObserver === "undefined") { setInViewport(true); return }
    const observer = new IntersectionObserver(([entry]) => setInViewport(entry.isIntersecting), { rootMargin: "100px" })
    observer.observe(sectionRef.current)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const update = () => setTabVisible(!document.hidden)
    const query = window.matchMedia("(prefers-reduced-motion: reduce)")
    setReducedMotion(query.matches)
    const motionChange = () => setReducedMotion(query.matches)
    document.addEventListener("visibilitychange", update)
    query.addEventListener("change", motionChange)
    update()
    return () => { document.removeEventListener("visibilitychange", update); query.removeEventListener("change", motionChange) }
  }, [])
  useEffect(() => {
    if (!multiple || !playing || hovered || focused || !inViewport || !tabVisible || reducedMotion) return
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % instructors.length), Math.max(4, copy.intervalSeconds) * 1000)
    return () => window.clearInterval(timer)
  }, [copy.intervalSeconds, focused, hovered, inViewport, instructors.length, multiple, playing, reducedMotion, tabVisible])

  if (!active) return null
  const move = (direction: -1 | 1) => setIndex((current) => (current + direction + instructors.length) % instructors.length)
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowLeft") { event.preventDefault(); move(-1); setPlaying(false) }
    if (event.key === "ArrowRight") { event.preventDefault(); move(1); setPlaying(false) }
  }
  const onTouchEnd = (event: TouchEvent<HTMLElement>) => {
    if (touchStart.current === null || !event.changedTouches.length) return
    const delta = event.changedTouches[0].clientX - touchStart.current
    touchStart.current = null
    if (Math.abs(delta) < 45) return
    move(delta > 0 ? -1 : 1)
    setPlaying(false)
  }
  const name = bn && active.nameBn ? active.nameBn : active.nameEn
  const designation = bn ? active.designationBn || active.designationEn : active.designationEn || active.designationBn
  const statement = bn ? active.statementBn || active.statementEn : active.statementEn || active.statementBn
  const qualifications = bn ? active.qualificationsBn || active.qualificationsEn : active.qualificationsEn || active.qualificationsBn
  const institutions = bn ? active.institutionsBn || active.institutionsEn : active.institutionsEn || active.institutionsBn
  const experience = bn ? active.experienceBn || active.experienceEn : active.experienceEn || active.experienceBn
  const expertise = (bn ? active.expertiseBn || active.expertiseEn : active.expertiseEn || active.expertiseBn).split(/\r?\n/).map((item) => item.trim()).filter(Boolean)
  const intro = bn ? copy.instructorsIntroBn || copy.instructorsIntroEn : copy.instructorsIntroEn || copy.instructorsIntroBn

  return <section ref={sectionRef} aria-labelledby="instructors-title" data-nosnippet={active.demo ? "true" : undefined} className="space-y-5">
    <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">{t("OUR EXPERIENCED EDUCATORS", "আমাদের অভিজ্ঞ শিক্ষক")}</p><h2 id="instructors-title" className="mt-1 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">{t("Meet the Minds Behind BD Economics", "BD Economics-এর শিক্ষকদের সঙ্গে পরিচিত হোন")}</h2>{intro ? <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600 dark:text-slate-300">{intro}</p> : null}</div>
    <div role="region" aria-roledescription={multiple ? t("carousel", "ক্যারোসেল") : undefined} aria-label={t("Instructor spotlight", "শিক্ষক পরিচিতি")} tabIndex={multiple ? 0 : undefined} onKeyDown={multiple ? onKeyDown : undefined} onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)} onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }} onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null }} onTouchEnd={onTouchEnd} className="overflow-hidden rounded-[1.75rem] border border-amber-200/70 bg-white shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:bg-slate-900">
      <div key={active.id} className="community-instructor-slide grid min-h-[20rem] sm:grid-cols-[minmax(240px,0.78fr)_1.22fr]">
        <div className="relative min-h-64 bg-slate-950 sm:min-h-[22rem]">
          <SafeImage src={active.imageUrl} alt={`${name}${designation ? ` — ${designation}` : ""}`} fallbackText={t("Profile photo not provided", "প্রোফাইল ছবি দেওয়া হয়নি")} className="object-cover" />
          {active.demo ? <span className="absolute left-4 top-4 rounded-full border border-amber-300/60 bg-slate-950/85 px-3 py-1 text-xs font-bold text-amber-200">{t("DEMO PREVIEW", "ডেমো প্রিভিউ")}</span> : null}
        </div>
        <div className="flex min-w-0 flex-col justify-center p-5 sm:p-8 lg:p-10">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-700 dark:text-amber-300">{t("Faculty spotlight", "শিক্ষক পরিচিতি")}</p>
          <h3 className="mt-2 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">{name}</h3>
          {designation ? <p className="mt-1 text-base font-semibold text-slate-600 dark:text-slate-300">{designation}</p> : null}
          {statement ? <blockquote className="mt-5 border-l-2 border-amber-500 pl-4 text-base leading-7 text-slate-700 dark:text-slate-200">{statement}</blockquote> : null}
          <dl className="mt-5 grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">
            {qualifications ? <div><dt className="font-bold text-slate-800 dark:text-slate-100">{t("Qualifications", "শিক্ষাগত যোগ্যতা")}</dt><dd className="mt-0.5 whitespace-pre-line text-slate-600 dark:text-slate-300">{qualifications}</dd></div> : null}
            {institutions ? <div><dt className="font-bold text-slate-800 dark:text-slate-100">{t("Institutions", "শিক্ষাপ্রতিষ্ঠান")}</dt><dd className="mt-0.5 whitespace-pre-line text-slate-600 dark:text-slate-300">{institutions}</dd></div> : null}
            {experience ? <div><dt className="font-bold text-slate-800 dark:text-slate-100">{t("Teaching experience", "শিক্ষকতার অভিজ্ঞতা")}</dt><dd className="mt-0.5 text-slate-600 dark:text-slate-300">{experience}</dd></div> : null}
            {expertise.length ? <div><dt className="font-bold text-slate-800 dark:text-slate-100">{t("Areas of expertise", "দক্ষতার ক্ষেত্র")}</dt><dd className="mt-0.5 text-slate-600 dark:text-slate-300">{expertise.join(" · ")}</dd></div> : null}
          </dl>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {active.demo ? <><button type="button" disabled className="inline-flex min-h-11 cursor-not-allowed items-center gap-2 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-500 dark:border-slate-700">{t("View Profile (DEMO)", "প্রোফাইল দেখুন (ডেমো)")}</button><span aria-label={t("Unconfigured social icon examples", "সেট না করা সামাজিক আইকনের নমুনা")} className="flex items-center gap-1">{[Facebook, Mail, MessageCircle, Youtube, Linkedin].map((Icon, iconIndex) => <span key={iconIndex} title={t("Preview icon only; destination not configured", "শুধু আইকন প্রিভিউ; গন্তব্য সেট করা নেই")} className="rounded-lg border border-slate-200 p-2 text-slate-400 dark:border-slate-700"><Icon aria-hidden="true" className="h-4 w-4" /></span>)}</span></> : <>
              {active.facebookUrl ? <a aria-label={`${name} Facebook`} className="rounded-xl border border-slate-200 p-3 text-blue-700 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:text-blue-300" href={active.facebookUrl} target="_blank" rel="noopener noreferrer"><Facebook className="h-5 w-5" /></a> : null}
              {active.email ? <a aria-label={`${name} email`} className="rounded-xl border border-slate-200 p-3 text-slate-700 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:text-slate-200" href={`mailto:${active.email}`}><Mail className="h-5 w-5" /></a> : null}
              {active.whatsappUrl ? <a aria-label={`${name} WhatsApp`} className="rounded-xl border border-slate-200 p-3 text-emerald-700 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:text-emerald-300" href={active.whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-5 w-5" /></a> : null}
              {active.youtubeUrl ? <a aria-label={`${name} YouTube`} className="rounded-xl border border-slate-200 p-3 text-red-700 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:text-red-300" href={active.youtubeUrl} target="_blank" rel="noopener noreferrer"><Youtube className="h-5 w-5" /></a> : null}
              {active.linkedInUrl ? <a aria-label={`${name} LinkedIn`} className="rounded-xl border border-slate-200 p-3 text-blue-800 hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:text-blue-300" href={active.linkedInUrl} target="_blank" rel="noopener noreferrer"><Linkedin className="h-5 w-5" /></a> : null}
              <Link href={`/instructors/${encodeURIComponent(active.slug)}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0b1929] px-4 text-sm font-bold text-amber-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">{t("View Full Profile", "সম্পূর্ণ পরিচিতি") }<ArrowRight className="h-4 w-4" /></Link>
            </>}
          </div>
          {active.demo ? <p className="mt-3 text-xs leading-5 text-slate-500">{t("This fictional sample is visible only to preview the design. Replace it with verified details.", "নকশা দেখানোর জন্য এই কাল্পনিক নমুনাটি দেখানো হচ্ছে। যাচাইকৃত তথ্য দিয়ে পরিবর্তন করুন।")}</p> : null}
        </div>
      </div>
      {multiple ? <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-6">
        <div className="flex items-center gap-2"><button type="button" onClick={() => { move(-1); setPlaying(false) }} aria-label={t("Previous instructor", "আগের শিক্ষক")} className="rounded-full border border-slate-300 p-2.5 hover:border-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700"><ArrowLeft className="h-4 w-4" /></button><button type="button" onClick={() => { move(1); setPlaying(false) }} aria-label={t("Next instructor", "পরের শিক্ষক")} className="rounded-full border border-slate-300 p-2.5 hover:border-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700"><ArrowRight className="h-4 w-4" /></button><span aria-live="polite" className="min-w-16 text-center font-mono text-sm font-semibold text-slate-600 dark:text-slate-300">{String(index + 1).padStart(2, "0")} / {String(instructors.length).padStart(2, "0")}</span></div>
        <div className="flex items-center gap-1" aria-label={t("Choose instructor", "শিক্ষক বেছে নিন")}>{instructors.map((person, dotIndex) => <button key={person.id} type="button" onClick={() => { setIndex(dotIndex); setPlaying(false) }} aria-label={t(`Show instructor ${dotIndex + 1}`, `শিক্ষক ${dotIndex + 1} দেখান`)} aria-current={dotIndex === index ? "true" : undefined} className={`h-2.5 rounded-full transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${dotIndex === index ? "w-7 bg-amber-500" : "w-2.5 bg-slate-300 dark:bg-slate-700"}`} />)}</div>
        <button type="button" onClick={() => setPlaying((value) => !value)} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-slate-300 px-3 text-sm font-semibold text-slate-700 hover:border-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:text-slate-200" aria-pressed={!playing}>{playing ? <><Pause className="h-4 w-4" />{t("Pause", "থামান")}</> : <><Play className="h-4 w-4" />{t("Resume", "চালু করুন")}</>}</button>
      </div> : null}
      {!active.demo && multiple ? <div className="sr-only"><Link href="/instructors">{t("View all instructors", "সব শিক্ষকের পরিচিতি দেখুন")}</Link></div> : null}
    </div>
    {!active.demo && multiple ? <Link href="/instructors" className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-amber-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-amber-300">{t("View All Instructors", "সব শিক্ষকের পরিচিতি দেখুন")}<ArrowDownRight className="h-4 w-4" /></Link> : null}
  </section>
}

function FacebookSection({ entries, copy }: { entries: FacebookCommunityEntry[]; copy: Copy }) {
  const { language } = useLanguage()
  const bn = language === "bn"
  const [filter, setFilter] = useState<"ALL" | "PAGE" | "GROUP">("ALL")
  const [expanded, setExpanded] = useState(false)
  const featured = featuredFacebookPage(entries)
  const remaining = entries.filter((entry) => entry.id !== featured?.id)
  const types = new Set(entries.map((entry) => entry.type))
  const showFilters = types.size > 1
  const filtered = useMemo(() => remaining.filter((entry) => filter === "ALL" || entry.type === filter), [filter, remaining])
  const visible = expanded ? filtered : filtered.slice(0, 4)
  const intro = bn ? copy.facebookIntroBn || copy.facebookIntroEn : copy.facebookIntroEn || copy.facebookIntroBn
  const t = (en: string, bnText: string) => bn ? bnText : en
  if (!entries.length) return null
  const communityCard = (entry: FacebookCommunityEntry, primary = false) => {
    const name = bn && entry.nameBn ? entry.nameBn : entry.nameEn
    const description = bn ? entry.descriptionBn || entry.descriptionEn : entry.descriptionEn || entry.descriptionBn
    const image = entry.profileImageUrl || entry.coverImageUrl
    return <article key={entry.id} data-nosnippet={entry.demo ? "true" : undefined} className={`overflow-hidden rounded-2xl border border-amber-200/60 bg-white/90 dark:border-slate-700 dark:bg-slate-900/80 ${primary ? "grid sm:grid-cols-[minmax(120px,0.24fr)_1fr]" : "flex h-full flex-col"}`}>
      <div className={`relative flex items-center justify-center bg-[#0b1929] text-[#d9ad5a] ${primary ? "min-h-36 sm:min-h-40" : "h-28"}`}>{image ? <SafeImage src={image} alt={t(`${name} Facebook ${entry.type === "PAGE" ? "Page" : "Group"}`, `${name} Facebook ${entry.type === "PAGE" ? "পেজ" : "গ্রুপ"}`)} fallbackText={t("Profile photo not provided", "প্রোফাইল ছবি দেওয়া হয়নি")} className="object-cover" /> : <Facebook aria-hidden="true" className="h-10 w-10" />}{entry.demo ? <span className="absolute left-3 top-3 rounded-full bg-slate-950/90 px-2.5 py-1 text-[11px] font-bold text-amber-200">{t("DEMO", "ডেমো")}</span> : null}</div>
      <div className={`flex min-w-0 flex-1 flex-col p-4 ${primary ? "justify-center sm:p-6" : ""}`}><div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300"><span>{entry.type === "PAGE" ? t("Facebook Page", "Facebook পেজ") : t("Facebook Group", "Facebook গ্রুপ")}</span>{primary && entry.officiallyVerified && !entry.demo ? <span className="inline-flex items-center gap-1 normal-case tracking-normal text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3.5 w-3.5" />{t("Official Page", "অফিশিয়াল পেজ")}</span> : null}</div><h3 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">{name}</h3>{description ? <p className="mt-2 flex-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{description}</p> : null}<div className="mt-4">{entry.demo ? <span className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-300 px-3 text-sm font-semibold text-slate-500 dark:border-slate-700">{t("Preview only — link not configured", "শুধু প্রিভিউ — লিংক সেট করা নেই")}</span> : <a href={entry.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-amber-500/70 px-3 text-sm font-bold text-slate-800 transition hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-amber-100 dark:hover:bg-slate-800">{entry.type === "PAGE" ? t("Visit Facebook Page", "Facebook পেজ দেখুন") : t("Join Facebook Group", "Facebook গ্রুপে যোগ দিন")}<ExternalLink aria-hidden="true" className="h-4 w-4" /></a>}</div></div>
    </article>
  }
  return <section aria-labelledby="facebook-community-title" data-nosnippet={entries.every((entry) => entry.demo) ? "true" : undefined} className="space-y-5 rounded-[1.75rem] border border-amber-200/60 bg-gradient-to-br from-[#0b1929] via-[#101e31] to-[#111b2a] p-5 text-white shadow-sm sm:p-7 lg:p-8">
    <header><p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-300">{t("OUR FACEBOOK COMMUNITY", "আমাদের Facebook কমিউনিটি")}</p><h2 id="facebook-community-title" className="mt-1 text-2xl font-black sm:text-3xl">{t("Stay Connected. Keep Learning.", "যুক্ত থাকুন, শিখতে থাকুন।")}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">{intro || t("Join our Facebook pages and academic communities to stay connected beyond the classroom.", "শ্রেণিকক্ষের বাইরেও যুক্ত থাকতে আমাদের Facebook পেজ ও শিক্ষামূলক কমিউনিটিতে যোগ দিন।")}</p></header>
    {featured ? <div>{communityCard(featured, true)}</div> : null}
    {showFilters ? <div className="flex flex-wrap gap-2" role="group" aria-label={t("Facebook community filters", "Facebook কমিউনিটি ফিল্টার")}>{(["ALL", "PAGE", "GROUP"] as const).map((key) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setExpanded(false) }} className={`min-h-10 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${filter === key ? "border-amber-400 bg-amber-300 text-[#071b36]" : "border-white/20 text-white hover:border-amber-300"}`}>{key === "ALL" ? t("All", "সব") : key === "PAGE" ? t("Pages", "পেজ") : t("Groups", "গ্রুপ")}</button>)}</div> : null}
    {visible.length ? <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">{visible.map((entry) => communityCard(entry))}</div> : <p className="text-sm text-slate-300">{t("No communities match this filter.", "এই ফিল্টারে কোনো কমিউনিটি নেই।")}</p>}
    {filtered.length > 4 ? <button type="button" onClick={() => setExpanded((value) => !value)} className="mx-auto flex min-h-10 items-center gap-2 rounded-full border border-amber-300/70 px-5 text-sm font-bold text-amber-100 transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">{expanded ? t("Show Less", "কম দেখুন") : t("View More Communities", "আরও কমিউনিটি দেখুন")}<ArrowRight className="h-4 w-4" /></button> : null}
  </section>
}

export function PublicInstructorCommunity({ instructors, entries, copy, mode = "all" }: { instructors: InstructorProfile[]; entries: FacebookCommunityEntry[]; copy: Copy; mode?: "all" | "instructors" | "facebook" }) {
  if (!instructors.length && !entries.length) return null
  return mode === "instructors" ? <InstructorSection instructors={instructors} copy={copy} /> : mode === "facebook" ? <FacebookSection entries={entries} copy={copy} /> : <div className="space-y-10"><InstructorSection instructors={instructors} copy={copy} /><FacebookSection entries={entries} copy={copy} /></div>
}
