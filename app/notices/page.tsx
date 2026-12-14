import type { Metadata } from "next"
import { cookies } from "next/headers"

import { GeneralNoticesList } from "@/components/general-notices-list"
import { getPublicNoticeCategories, getPublicNotices } from "@/lib/general-notice-store"
import { createServerTranslator } from "@/lib/i18n/server"
import type { Language } from "@/lib/i18n/types"
import { publicSiteUrl } from "@/lib/public-site-url"
import { breadcrumbJsonLd } from "@/lib/seo"
import { StructuredData } from "@/components/structured-data"

export const dynamic = "force-dynamic"

async function language(): Promise<Language> {
  return (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
}

export async function generateMetadata(): Promise<Metadata> {
  const [lang, page] = await Promise.all([language(), getPublicNotices({ take: 1 })])
  const t = createServerTranslator(lang)
  return {
    title: { absolute: t("noticeBoard.pageTitle") },
    description: t("noticeBoard.pageDescription"),
    alternates: { canonical: `${publicSiteUrl()}/notices` },
    openGraph: { type: "website", title: t("noticeBoard.pageTitle"), description: t("noticeBoard.pageDescription"), url: `${publicSiteUrl()}/notices`, siteName: "BD Economics", images: [{ url: `${publicSiteUrl()}/social-share.png`, alt: "BD Economics" }] },
    twitter: { card: "summary_large_image", title: t("noticeBoard.pageTitle"), description: t("noticeBoard.pageDescription"), images: [`${publicSiteUrl()}/social-share.png`] },
    ...(page.settings.enabled && page.total > 0 ? {} : { robots: { index: false, follow: true } }),
  }
}

export default async function NoticesPage() {
  const lang = await language()
  const t = createServerTranslator(lang)
  const [page, categories] = await Promise.all([getPublicNotices({ take: 12 }), getPublicNoticeCategories()])
  if (!page.settings.enabled) return <main className="mx-auto max-w-5xl px-4 py-14 sm:px-6"><h1 className="text-3xl font-black">{t("noticeBoard.title")}</h1><p className="mt-4 text-slate-600 dark:text-slate-300">{t("noticeBoard.empty")}</p></main>
  return <><StructuredData data={breadcrumbJsonLd(publicSiteUrl(), [
    { name: lang === "bn" ? "হোম" : "Home", path: "/" },
    { name: t("noticeBoard.pageTitle"), path: "/notices" },
  ])} /><main className="mx-auto max-w-6xl space-y-7 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
    <header className="rounded-[1.75rem] border border-amber-200/70 bg-gradient-to-br from-white via-amber-50/60 to-white p-6 shadow-sm dark:border-slate-700 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 sm:p-9">
      <p className="text-xs font-bold uppercase tracking-[0.17em] text-amber-800 dark:text-amber-300">BD Economics</p>
      <h1 className="mt-2 text-3xl font-black text-slate-950 dark:text-white sm:text-4xl">{t("noticeBoard.title")}</h1>
      <p className="mt-2 text-base leading-7 text-slate-600 dark:text-slate-300">{t("noticeBoard.subtitle")}</p>
    </header>
    {page.settings.enabled && page.total > 0 ? <GeneralNoticesList initialItems={page.items} initialTotal={page.total} initialCategories={categories} newIndicatorDays={page.settings.newIndicatorDays} /> : <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-600 dark:border-slate-700 dark:text-slate-300">{t("noticeBoard.empty")}</p>}
  </main></>
}
