"use client"

import Image from "next/image"
import Link from "next/link"
import { useMemo, useState } from "react"
import { Facebook, Mail, MessageCircle, UsersRound } from "lucide-react"
import { useLanguage } from "@/components/language-provider"
import type { FacebookCommunityEntry, InstructorProfile } from "@/lib/public-community"

function SafeImage({ src, alt, className }: { src: string; alt: string; className: string }) {
  if (!src) return <div className={`${className} flex items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-amber-300`}><UsersRound aria-hidden="true" className="h-10 w-10" /></div>
  return <Image unoptimized src={src} alt={alt} fill sizes="(max-width: 768px) 90vw, 30vw" className={className} />
}

export function PublicInstructorCommunity({ instructors, entries }: { instructors: InstructorProfile[]; entries: FacebookCommunityEntry[] }) {
  const { language } = useLanguage()
  const bn = language === "bn"
  const [filter, setFilter] = useState<"ALL" | "PAGE" | "GROUP">("ALL")
  const [expanded, setExpanded] = useState(false)
  const shownEntries = useMemo(() => entries.filter((entry) => filter === "ALL" || entry.type === filter), [entries, filter])
  const visibleEntries = expanded ? shownEntries : shownEntries.slice(0, 6)
  if (!instructors.length && !entries.length) return null
  return <div className="space-y-12">
    {instructors.length ? <section aria-labelledby="instructors-title" className="space-y-5">
      <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">{bn ? "আমাদের শিক্ষক" : "Our educators"}</p><h2 id="instructors-title" className="mt-1 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">{bn ? "শিক্ষক পরিচিতি" : "Meet Our Instructors"}</h2></div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{instructors.map((person) => {
        const name = bn && person.nameBn ? person.nameBn : person.nameEn
        const qualifications = bn ? person.qualificationsBn || person.qualificationsEn : person.qualificationsEn || person.qualificationsBn
        const experience = bn ? person.experienceBn || person.experienceEn : person.experienceEn || person.experienceBn
        const expertise = (bn ? person.expertiseBn || person.expertiseEn : person.expertiseEn || person.expertiseBn).split(/\r?\n/).map((item) => item.trim()).filter(Boolean).slice(0, 3)
        return <article key={person.id} className="overflow-hidden rounded-3xl border border-amber-200/70 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <Link href={`/instructors/${encodeURIComponent(person.slug)}`} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">
            <div className="relative aspect-[4/3] overflow-hidden bg-slate-900"><SafeImage src={person.imageUrl} alt={`${name}${person.designationEn ? ` — ${person.designationEn}` : ""}`} className="object-cover transition duration-500 group-hover:scale-[1.02]" /><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 to-transparent p-4 pt-12"><h3 className="text-xl font-bold text-white">{name}</h3><p className="mt-1 text-sm text-amber-200">{bn && person.designationBn ? person.designationBn : person.designationEn}</p></div></div>
            <p className="min-h-20 p-4 text-sm leading-6 text-slate-600 dark:text-slate-300">{bn && person.statementBn ? person.statementBn : person.statementEn}</p>
            {qualifications || experience || expertise.length ? <div className="space-y-1 px-4 pb-3 text-xs text-slate-600 dark:text-slate-300">
              {qualifications ? <p><span className="font-semibold">{bn ? "যোগ্যতা" : "Qualifications"}:</span> {qualifications}</p> : null}
              {experience ? <p><span className="font-semibold">{bn ? "অভিজ্ঞতা" : "Experience"}:</span> {experience}</p> : null}
              {expertise.length ? <p><span className="font-semibold">{bn ? "দক্ষতা" : "Expertise"}:</span> {expertise.join(" · ")}</p> : null}
            </div> : null}
            <span className="mx-4 mb-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0b1929] px-4 text-sm font-bold text-amber-200">{bn ? "পূর্ণ পরিচিতি দেখুন" : "View Profile"}</span>
          </Link>
          <div className="flex flex-wrap gap-2 border-t border-slate-100 p-3 dark:border-slate-800">
            {person.facebookUrl ? <a aria-label={`${name} Facebook`} className="rounded-full p-2 text-blue-700 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-blue-300 dark:hover:bg-slate-800" href={person.facebookUrl} target="_blank" rel="noopener noreferrer"><Facebook className="h-5 w-5" /></a> : null}
            {person.email ? <a aria-label={`${name} email`} className="rounded-full p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-slate-200 dark:hover:bg-slate-800" href={`mailto:${person.email}`}><Mail className="h-5 w-5" /></a> : null}
            {person.whatsappUrl ? <a aria-label={`${name} WhatsApp`} className="rounded-full p-2 text-emerald-700 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-emerald-300 dark:hover:bg-slate-800" href={person.whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-5 w-5" /></a> : null}
          </div>
        </article>
      })}</div>
    </section> : null}
    {entries.length ? <section aria-labelledby="facebook-community-title" className="space-y-5">
      <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">{bn ? "সামাজিক শিক্ষার্থী কমিউনিটি" : "Connect with our learners"}</p><h2 id="facebook-community-title" className="mt-1 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">{bn ? "Facebook কমিউনিটি" : "Facebook Community"}</h2></div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={bn ? "কমিউনিটি ফিল্টার" : "Community filters"}>{(["ALL", "PAGE", "GROUP"] as const).map((key) => <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setExpanded(false) }} className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 ${filter === key ? "border-amber-500 bg-[#0b1929] text-amber-200" : "border-slate-300 text-slate-700 hover:border-amber-400 dark:border-slate-700 dark:text-slate-200"}`}>{key === "ALL" ? (bn ? "সব" : "All") : key === "PAGE" ? (bn ? "পেজ" : "Pages") : (bn ? "গ্রুপ" : "Groups")}</button>)}</div>
      {visibleEntries.length ? <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{visibleEntries.map((entry) => <article key={entry.id} className="overflow-hidden rounded-3xl border border-amber-200/70 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
        <div className="relative h-32 bg-slate-900">{entry.coverImageUrl ? <SafeImage src={entry.coverImageUrl} alt="" className="object-cover opacity-80" /> : <div className="absolute inset-0 bg-gradient-to-br from-[#0b1929] via-slate-800 to-amber-950" />}</div>
        <div className="relative -mt-9 px-4"><div className="relative h-[4.5rem] w-[4.5rem] overflow-hidden rounded-2xl border-2 border-white bg-[#0b1929] shadow-md dark:border-slate-900">{entry.profileImageUrl ? <SafeImage src={entry.profileImageUrl} alt="" className="object-cover" /> : <div className="flex h-full items-center justify-center text-amber-300"><Facebook className="h-7 w-7" /></div>}</div></div>
        <div className="p-4 pt-3"><p className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">{entry.type === "PAGE" ? (bn ? "Facebook পেজ" : "Facebook Page") : (bn ? "Facebook গ্রুপ" : "Facebook Group")}</p><h3 className="mt-1 text-lg font-bold text-slate-950 dark:text-white">{bn && entry.nameBn ? entry.nameBn : entry.nameEn}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-slate-600 dark:text-slate-300">{bn && entry.descriptionBn ? entry.descriptionBn : entry.descriptionEn}</p>{entry.statisticsVerifiedAt && (entry.followerCount !== null || entry.memberCount !== null) ? <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-200">{entry.type === "PAGE" ? `${entry.followerCount?.toLocaleString(bn ? "bn-BD" : "en-BD")} ${bn ? "অনুসারী" : "followers"}` : `${entry.memberCount?.toLocaleString(bn ? "bn-BD" : "en-BD")} ${bn ? "সদস্য" : "members"}`}</p> : null}<a href={entry.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-[#0b1929] px-4 text-sm font-bold text-amber-200 transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">{entry.type === "PAGE" ? (bn ? "পেজ দেখুন" : "Visit Page") : (bn ? "গ্রুপে যোগ দিন" : "Join Group")}</a></div>
      </article>)}</div> : <p className="text-sm text-slate-500">{bn ? "এই ধরনের কোনো কমিউনিটি নেই।" : "No communities of this type are available."}</p>}
      {shownEntries.length > 6 ? <button type="button" onClick={() => setExpanded((value) => !value)} className="mx-auto block min-h-11 rounded-full border border-amber-500 px-5 text-sm font-semibold text-slate-800 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:text-white dark:hover:bg-slate-800">{expanded ? (bn ? "কম দেখুন" : "Show less") : (bn ? "আরও দেখুন" : "View more")}</button> : null}
    </section> : null}
  </div>
}
