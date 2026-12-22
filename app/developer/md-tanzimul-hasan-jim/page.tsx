import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { cookies } from "next/headers"
import { ArrowLeft, ArrowRight, ExternalLink, Github } from "lucide-react"

import { developerProfile } from "@/lib/developer-profile"

const developerCopy = {
  en: {
    title: "Md Tanzimul Hasan Jim | Co-Founder of Economics Studies",
    description: "Meet Md Tanzimul Hasan Jim, Co-Founder of Economics Studies and the designer and developer of BD Economics, an online economics learning platform in Bangladesh.",
    about: "About",
    roles: "Professional roles",
    contribution: "Contribution to BD Economics",
    project: "Featured project",
    back: "Return to BD Economics",
    courses: "Explore courses",
    photoUnavailable: "Profile photograph not yet available",
  },
  bn: {
    title: "Md Tanzimul Hasan Jim | Economics Studies-এর সহ-প্রতিষ্ঠাতা",
    description: "Economics Studies-এর সহ-প্রতিষ্ঠাতা এবং BD Economics-এর ডিজাইনার ও ডেভেলপার Md Tanzimul Hasan Jim সম্পর্কে জানুন।",
    about: "পরিচিতি",
    roles: "পেশাগত ভূমিকা",
    contribution: "BD Economics-এ অবদান",
    project: "প্রধান প্রকল্প",
    back: "BD Economics-এ ফিরে যান",
    courses: "কোর্স দেখুন",
    photoUnavailable: "প্রোফাইল ছবি এখনো যুক্ত হয়নি",
  },
} as const

export async function generateMetadata(): Promise<Metadata> {
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const copy = developerCopy[language]
  return {
    title: { absolute: copy.title },
    description: copy.description,
    applicationName: "BD Economics",
    alternates: { canonical: developerProfile.profileUrl },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: {
      type: "website",
      siteName: "BD Economics",
      url: developerProfile.profileUrl,
      title: copy.title,
      description: copy.description,
      locale: language === "bn" ? "bn_BD" : "en_BD",
      ...(developerProfile.photoPath ? { images: [{ url: developerProfile.photoPath, alt: developerProfile.photoAlt }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: copy.title,
      description: copy.description,
      ...(developerProfile.photoPath ? { images: [developerProfile.photoPath] } : {}),
    },
  }
}

function serializeJsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c")
}

export default async function DeveloperProfilePage() {
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const bn = language === "bn"
  const copy = developerCopy[language]
  const graph = [
    {
      "@type": "Person",
      "@id": developerProfile.personId,
      name: developerProfile.name,
      alternateName: [...developerProfile.alternateNames],
      url: developerProfile.profileUrl,
      jobTitle: developerProfile.roles.slice(0, 2),
      description: developerProfile.biography[language],
      sameAs: [developerProfile.facebookUrl, developerProfile.githubUrl],
      ...(developerProfile.photoPath ? { image: { "@id": `${developerProfile.profileUrl}#photo` } } : {}),
    },
    {
      "@type": "ProfilePage",
      "@id": `${developerProfile.profileUrl}#profilepage`,
      url: developerProfile.profileUrl,
      name: copy.title,
      description: copy.description,
      inLanguage: bn ? "bn-BD" : "en-BD",
      mainEntity: { "@id": developerProfile.personId },
      isPartOf: { "@id": developerProfile.websiteId },
    },
    {
      "@type": "Organization",
      "@id": developerProfile.organizationId,
      name: "Economics Studies",
      founder: { "@id": developerProfile.personId },
    },
    {
      "@type": "WebSite",
      "@id": developerProfile.websiteId,
      url: "https://bdeconomics.com/",
      name: "BD Economics",
      creator: { "@id": developerProfile.personId },
    },
    ...(developerProfile.photoPath ? [{
      "@type": "ImageObject",
      "@id": `${developerProfile.profileUrl}#photo`,
      contentUrl: new URL(developerProfile.photoPath, "https://bdeconomics.com").toString(),
      name: developerProfile.photoAlt,
      caption: developerProfile.photoAlt,
      representativeOfPage: true,
    }] : []),
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "BD Economics", item: "https://bdeconomics.com/" },
        { "@type": "ListItem", position: 2, name: copy.title, item: developerProfile.profileUrl },
      ],
    },
  ]

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd({ "@context": "https://schema.org", "@graph": graph }) }} />
      <nav aria-label={bn ? "ব্রেডক্রাম্ব" : "Breadcrumb"} className="mb-5 flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <Link href="/" className="underline-offset-4 hover:underline">BD Economics</Link><span aria-hidden="true">/</span><span aria-current="page">{developerProfile.name}</span>
      </nav>
      <article className="overflow-hidden rounded-3xl border border-[#D4AF57]/30 bg-white shadow-xl shadow-slate-950/5 dark:bg-slate-900">
        <header className="grid items-center gap-7 bg-gradient-to-br from-[#0B1929] to-[#18283b] p-6 text-white sm:grid-cols-[auto_1fr] sm:p-9 lg:p-12">
          {developerProfile.photoPath ? (
            <Image src={developerProfile.photoPath} alt={developerProfile.photoAlt} width={240} height={240} priority sizes="(max-width: 640px) 9rem, 15rem" className="h-36 w-36 rounded-3xl border border-[#D4AF57]/60 object-cover shadow-lg sm:h-48 sm:w-48" />
          ) : (
            <div role="img" aria-label={copy.photoUnavailable} className="grid h-36 w-36 place-items-center rounded-3xl border border-[#D4AF57]/60 bg-[#D4AF57]/15 font-serif text-5xl font-black text-[#F1D58C] sm:h-48 sm:w-48">TH</div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#F1D58C]">{bn ? "BD Economics ডেভেলপার প্রোফাইল" : "BD Economics Developer Profile"}</p>
            <h1 className="mt-3 break-words font-serif text-3xl font-black leading-tight sm:text-4xl lg:text-5xl">{developerProfile.name}</h1>
            <p className="mt-4 text-base font-semibold leading-7 text-slate-200 sm:text-lg">
              {bn ? "Economics Studies-এর সহ-প্রতিষ্ঠাতা" : "Co-Founder of Economics Studies"}<br />
              {bn ? "BD Economics-এর ডিজাইনার ও ডেভেলপার" : "Designer & Developer of BD Economics"}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a href={developerProfile.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label={`${developerProfile.name} on Facebook`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-4 py-2 font-semibold transition hover:border-[#D4AF57] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]"><ExternalLink aria-hidden="true" className="h-4 w-4" />Facebook</a>
              <a href={developerProfile.githubUrl} target="_blank" rel="noopener noreferrer" aria-label={`${developerProfile.name} on GitHub`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-4 py-2 font-semibold transition hover:border-[#D4AF57] hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57]"><Github aria-hidden="true" className="h-4 w-4" />GitHub</a>
            </div>
          </div>
        </header>
        <div className="grid gap-8 p-6 sm:p-9 lg:grid-cols-[1.2fr_0.8fr] lg:p-12">
          <div className="space-y-8">
            <section aria-labelledby="developer-about-heading">
              <h2 id="developer-about-heading" className="text-xl font-black text-slate-950 dark:text-white">{copy.about}</h2>
              <p className="mt-3 text-base leading-8 text-slate-700 dark:text-slate-200">{developerProfile.biography[language]}</p>
            </section>
            <section aria-labelledby="developer-contribution-heading">
              <h2 id="developer-contribution-heading" className="text-xl font-black text-slate-950 dark:text-white">{copy.contribution}</h2>
              <p className="mt-3 text-base leading-8 text-slate-700 dark:text-slate-200">{bn ? "তিনি BD Economics ওয়েবসাইটের ডিজাইন ও ডেভেলপমেন্টে কাজ করেছেন।" : "He has worked on the design and development of the BD Economics website."}</p>
            </section>
          </div>
          <aside className="space-y-5">
            <section className="rounded-2xl border border-slate-200 p-5 dark:border-slate-700" aria-labelledby="developer-roles-heading">
              <h2 id="developer-roles-heading" className="font-bold text-slate-950 dark:text-white">{copy.roles}</h2>
              <ul className="mt-3 space-y-3 text-sm leading-6 text-slate-700 dark:text-slate-200">
                <li>{bn ? "Economics Studies-এর সহ-প্রতিষ্ঠাতা" : "Co-Founder of Economics Studies"}</li>
                <li>{bn ? "BD Economics-এর ডিজাইনার ও ডেভেলপার" : "Designer & Developer of BD Economics"}</li>
              </ul>
            </section>
            <section className="rounded-2xl border border-[#D4AF57]/40 bg-[#D4AF57]/5 p-5 dark:bg-[#D4AF57]/10" aria-labelledby="developer-project-heading">
              <h2 id="developer-project-heading" className="font-bold text-slate-950 dark:text-white">{copy.project}</h2>
              <p className="mt-2 text-lg font-black text-slate-950 dark:text-white">BD Economics</p>
              <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">{developerProfile.projectDescription}</p>
              <a href="https://bdeconomics.com/" className="mt-3 inline-flex min-h-10 items-center gap-2 font-semibold text-[#8B6818] underline-offset-4 hover:underline dark:text-[#F1D58C]">bdeconomics.com<ExternalLink aria-hidden="true" className="h-4 w-4" /></a>
            </section>
          </aside>
        </div>
      </article>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 font-semibold hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:border-slate-700 dark:hover:bg-slate-800"><ArrowLeft aria-hidden="true" className="h-4 w-4" />{copy.back}</Link>
        <Link href="/courses" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0B1929] px-4 py-2 font-semibold text-white hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF57] dark:bg-[#D4AF57] dark:text-[#0B1929] dark:hover:bg-[#E5C36E]">{copy.courses}<ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
      </div>
    </main>
  )
}
