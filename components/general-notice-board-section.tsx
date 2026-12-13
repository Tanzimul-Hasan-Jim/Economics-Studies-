"use client"

import Image from "next/image"
import Link from "next/link"
import { ArrowRight, BellRing, BookOpenCheck, CalendarDays, CalendarRange, CircleAlert, GraduationCap, Tag, Wrench } from "lucide-react"

import { useLanguage } from "@/components/language-provider"
import { isNoticeNew } from "@/lib/general-notices"

export type NoticeCardData = {
  id: string
  slug: string
  categorySlug: string
  titleEn: string
  titleBn: string | null
  summaryEn: string
  summaryBn: string | null
  isPinned: boolean
  publishedAt: Date | string | null
  createdAt: Date | string
  category: { nameEn: string; nameBn: string }
  attachments: Array<{ id: string; kind: "IMAGE" | "PDF"; url: string; nameEn: string; nameBn: string | null }>
}

const iconByCategory = {
  general: BellRing, academic: GraduationCap, admission: BookOpenCheck, examination: BookOpenCheck,
  "class-schedule": CalendarDays, "special-offer": Tag, "important-update": CircleAlert, maintenance: Wrench, events: CalendarRange,
}

function publishedDate(value: Date | string | null, language: "en" | "bn") {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" }).format(date)
}

export function NoticeCards({ items, newIndicatorDays }: { items: NoticeCardData[]; newIndicatorDays: number }) {
  const { language, t } = useLanguage()
  const now = new Date()
  return <div className="grid gap-4 md:grid-cols-2">
    {items.map((notice) => {
      const Icon = iconByCategory[notice.categorySlug as keyof typeof iconByCategory] ?? BellRing
      const image = notice.attachments.find((attachment) => attachment.kind === "IMAGE")
      return <Link key={notice.id} href={`/notices/${notice.slug}`} className="group flex min-w-0 gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-amber-400/80 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:bg-slate-900 sm:p-5">
        {image ? <div className="relative hidden h-24 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-800 sm:block"><Image src={image.url} alt={language === "bn" ? image.nameBn || image.nameEn : image.nameEn} fill sizes="112px" className="object-cover" /></div> : <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300"><Icon className="h-5 w-5" aria-hidden="true" /></span>}
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="text-amber-800 dark:text-amber-300">{language === "bn" ? notice.category.nameBn : notice.category.nameEn}</span>
            {notice.isPinned ? <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">{t("noticeBoard.pinned")}</span> : null}
            {isNoticeNew(notice.publishedAt, now, newIndicatorDays) ? <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200">{t("noticeBoard.new")}</span> : null}
          </span>
          <span className="mt-2 block text-base font-extrabold leading-snug text-slate-950 group-hover:text-amber-800 dark:text-white dark:group-hover:text-amber-300">{language === "bn" ? notice.titleBn || notice.titleEn : notice.titleEn || notice.titleBn}</span>
          <span className="mt-1 block text-sm leading-6 text-slate-600 dark:text-slate-300">{language === "bn" ? notice.summaryBn || notice.summaryEn : notice.summaryEn || notice.summaryBn}</span>
          <time className="mt-3 block text-xs text-slate-500 dark:text-slate-400" dateTime={new Date(notice.publishedAt ?? notice.createdAt).toISOString()}>{publishedDate(notice.publishedAt ?? notice.createdAt, language)}</time>
        </span>
      </Link>
    })}
  </div>
}

export function GeneralNoticeBoardSection({ items, newIndicatorDays }: { items: NoticeCardData[]; newIndicatorDays: number }) {
  const { t } = useLanguage()
  if (!items.length) return null
  return <section aria-labelledby="general-notice-board-title" className="rounded-[1.75rem] border border-amber-200/80 bg-gradient-to-br from-white via-amber-50/50 to-white p-5 shadow-sm dark:border-slate-700 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 sm:p-7">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-amber-800 dark:text-amber-300"><BellRing className="h-4 w-4" aria-hidden="true" />{t("noticeBoard.subtitle")}</p>
        <h2 id="general-notice-board-title" className="mt-2 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">{t("noticeBoard.title")}</h2>
      </div>
      <Link href="/notices" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-600/40 px-4 py-2 text-sm font-bold text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-400/40 dark:text-amber-200 dark:hover:bg-amber-950/60">{t("noticeBoard.viewAll")}<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
    </div>
    <NoticeCards items={items} newIndicatorDays={newIndicatorDays} />
  </section>
}
