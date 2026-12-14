import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import { ArrowLeft, ExternalLink, FileText } from "lucide-react"

import { GeneralNoticeShareButton } from "@/components/general-notice-share-button"
import { getPublicNoticeBySlug } from "@/lib/general-notice-store"
import { createServerTranslator } from "@/lib/i18n/server"
import type { Language } from "@/lib/i18n/types"
import { publicSiteUrl } from "@/lib/public-site-url"
import { breadcrumbJsonLd } from "@/lib/seo"
import { StructuredData } from "@/components/structured-data"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { buildSocialPreview } from "@/lib/social-share"

type Params = { params: Promise<{ slug: string }> }
async function resolveLanguage(): Promise<Language> { return (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en" }
function textDate(value: Date | string, language: Language) {
  return new Intl.DateTimeFormat(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" }).format(new Date(value))
}
function isoDate(value: Date | string) { return new Date(value).toISOString() }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const [{ slug }, language] = await Promise.all([params, resolveLanguage()])
  const notice = await getPublicNoticeBySlug(slug)
  if (!notice) return { title: "Notice unavailable | BD Economics", robots: { index: false, follow: false } }
  const title = (language === "bn" ? notice.titleBn || notice.titleEn : notice.titleEn || notice.titleBn) ?? ""
  const description = (language === "bn" ? notice.summaryBn || notice.summaryEn : notice.summaryEn || notice.summaryBn) ?? ""
  const url = `${publicSiteUrl()}/notices/${notice.slug}`
  const image = notice.attachments.find((attachment) => attachment.kind === "IMAGE")?.url
  const social = buildSocialPreview(await getLandingPageSettings(), language, { title, description, url, image, type: "article" })
  return {
    title: { absolute: social.title },
    description: social.description,
    alternates: { canonical: url },
    openGraph: { ...social.openGraph, type: "article", publishedTime: isoDate(notice.publishedAt ?? notice.createdAt), modifiedTime: isoDate(notice.updatedAt) },
    twitter: social.twitter,
  }
}

export default async function NoticeDetailPage({ params }: Params) {
  const [{ slug }, language] = await Promise.all([params, resolveLanguage()])
  const notice = await getPublicNoticeBySlug(slug)
  if (!notice) notFound()
  const t = createServerTranslator(language)
  const title = language === "bn" ? notice.titleBn || notice.titleEn : notice.titleEn || notice.titleBn
  const summary = language === "bn" ? notice.summaryBn || notice.summaryEn : notice.summaryEn || notice.summaryBn
  const body = language === "bn" ? notice.bodyBn || notice.bodyEn : notice.bodyEn || notice.bodyBn
  const categoryName = language === "bn" ? notice.category.nameBn : notice.category.nameEn
  const publishedAt = notice.publishedAt ?? notice.createdAt
  const links = Array.isArray(notice.externalLinks) ? notice.externalLinks as Array<{ labelEn: string; labelBn?: string; url: string }> : []
  const images = notice.attachments.filter((attachment) => attachment.kind === "IMAGE")
  const documents = notice.attachments.filter((attachment) => attachment.kind === "PDF")
  const article = { "@context": "https://schema.org", "@type": "Article", headline: title, description: summary, datePublished: isoDate(publishedAt), dateModified: isoDate(notice.updatedAt), articleSection: categoryName, mainEntityOfPage: `${publicSiteUrl()}/notices/${notice.slug}`, publisher: { "@type": "Organization", name: "BD Economics", url: publicSiteUrl() } }
  const breadcrumbs = breadcrumbJsonLd(publicSiteUrl(), [
    { name: language === "bn" ? "হোম" : "Home", path: "/" },
    { name: language === "bn" ? "নোটিশ বোর্ড" : "Notices", path: "/notices" },
    { name: title || "Notice", path: `/notices/${notice.slug}` },
  ])
  return <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><Link href="/notices" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-amber-800 hover:text-amber-950 dark:text-amber-300 dark:hover:text-amber-200"><ArrowLeft className="h-4 w-4" />{t("noticeBoard.back")}</Link><GeneralNoticeShareButton /></div>
    <article className="overflow-hidden rounded-[1.75rem] border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-gradient-to-br from-amber-50 via-white to-white p-6 dark:border-slate-800 dark:from-slate-900 dark:via-slate-950 dark:to-slate-950 sm:p-9">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold"><span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200">{categoryName}</span>{notice.isPinned ? <span className="rounded-full border border-amber-400/50 px-3 py-1 text-amber-800 dark:text-amber-300">{t("noticeBoard.pinned")}</span> : null}</div>
        <h1 className="mt-4 text-3xl font-black leading-tight text-slate-950 dark:text-white sm:text-4xl">{title}</h1>
        <p className="mt-3 text-lg leading-8 text-slate-600 dark:text-slate-300">{summary}</p>
        <time className="mt-4 block text-sm text-slate-500 dark:text-slate-400" dateTime={isoDate(publishedAt)}>{t("noticeBoard.date", { date: textDate(publishedAt, language) })}</time>
      </header>
      <div className="space-y-7 p-6 sm:p-9">
        {images.map((image) => <figure key={image.id} className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-slate-100 dark:bg-slate-900"><Image src={image.url} alt={language === "bn" ? image.nameBn || image.nameEn : image.nameEn} fill priority={images[0]?.id === image.id} sizes="(max-width: 768px) 100vw, 800px" className="object-contain" /></figure>)}
        <div className="whitespace-pre-wrap break-words text-base leading-8 text-slate-800 dark:text-slate-200">{body}</div>
        {documents.length ? <section aria-labelledby="notice-attachments-heading"><h2 id="notice-attachments-heading" className="text-lg font-extrabold text-slate-950 dark:text-white">{t("noticeBoard.attachments")}</h2><div className="mt-3 flex flex-wrap gap-3">{documents.map((document) => { const name = language === "bn" ? document.nameBn || document.nameEn : document.nameEn; return <a key={document.id} href={document.url} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-amber-300/70 px-4 py-2 text-sm font-bold text-amber-900 hover:bg-amber-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-800 dark:text-amber-200 dark:hover:bg-amber-950/40" download><FileText className="h-4 w-4" />{t("noticeBoard.download", { name })}</a> })}</div></section> : null}
        {links.length ? <section aria-labelledby="notice-links-heading"><h2 id="notice-links-heading" className="text-lg font-extrabold text-slate-950 dark:text-white">{t("noticeBoard.relatedLinks")}</h2><div className="mt-3 flex flex-wrap gap-3">{links.map((link, index) => <a key={`${link.url}-${index}`} href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-slate-100">{language === "bn" ? link.labelBn || link.labelEn : link.labelEn || link.labelBn}<ExternalLink className="h-3.5 w-3.5" /></a>)}</div></section> : null}
      </div>
    </article>
    <StructuredData data={[article, breadcrumbs]} />
  </main>
}
