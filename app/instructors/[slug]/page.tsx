import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Facebook, Mail, MessageCircle } from "lucide-react"
import { StructuredData } from "@/components/structured-data"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { publicInstructorProfiles } from "@/lib/public-community"
import { publicSiteUrl } from "@/lib/public-site-url"

async function findProfile(slug: string) {
  const settings = await getLandingPageSettings()
  if (!settings.instructorsEnabled) return null
  return publicInstructorProfiles(settings.instructors).find((profile) => profile.slug === slug) ?? null
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const profile = await findProfile(slug)
  if (!profile) return { title: "Instructor not found | BD Economics", robots: { index: false, follow: false } }
  const title = `${profile.nameEn} | BD Economics`
  const description = profile.statementEn || profile.designationEn || `Instructor profile for ${profile.nameEn} at BD Economics.`
  const canonical = `${publicSiteUrl()}/instructors/${encodeURIComponent(profile.slug)}`
  return { title: { absolute: title }, description, alternates: { canonical }, openGraph: { type: "profile", title, description, url: canonical, siteName: "BD Economics", ...(profile.imageUrl ? { images: [profile.imageUrl] } : {}) }, robots: { index: true, follow: true } }
}

export default async function InstructorProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const profile = await findProfile(slug)
  if (!profile) notFound()
  const canonical = `${publicSiteUrl()}/instructors/${encodeURIComponent(profile.slug)}`
  const person = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: `${profile.nameEn} | BD Economics`,
    url: canonical,
    mainEntity: {
      "@type": "Person",
      name: profile.nameEn,
      ...(profile.designationEn ? { jobTitle: profile.designationEn } : {}),
      ...(profile.statementEn ? { description: profile.statementEn } : {}),
      ...(profile.imageUrl ? { image: profile.imageUrl } : {}),
      sameAs: profile.facebookUrl ? [profile.facebookUrl] : [],
      ...(profile.email ? { email: profile.email } : {}),
    },
  }
  return <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-16"><StructuredData data={person} /><nav className="mb-6 text-sm text-slate-500"><Link className="hover:text-amber-700" href="/about">About BD Economics</Link><span aria-hidden="true"> / </span><span>{profile.nameEn}</span></nav><article className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"><div className="grid sm:grid-cols-[minmax(220px,0.8fr)_1.2fr]">{profile.imageUrl ? <div className="relative min-h-72 bg-slate-900"><Image unoptimized src={profile.imageUrl} alt={profile.nameEn} fill sizes="(max-width: 640px) 100vw, 40vw" className="object-cover" /></div> : null}<div className="flex flex-col justify-center p-6 sm:p-9"><p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">BD Economics Instructor</p><h1 className="mt-3 text-3xl font-black text-slate-950 dark:text-white">{profile.nameEn}</h1>{profile.nameBn ? <p lang="bn" className="mt-1 text-xl font-semibold text-slate-700 dark:text-slate-200">{profile.nameBn}</p> : null}{profile.designationEn || profile.designationBn ? <p className="mt-3 text-base font-semibold text-slate-600 dark:text-slate-300">{profile.designationEn}{profile.designationBn ? ` · ${profile.designationBn}` : ""}</p> : null}{profile.statementEn ? <p className="mt-5 leading-7 text-slate-700 dark:text-slate-200">{profile.statementEn}</p> : null}{profile.statementBn ? <p lang="bn" className="mt-3 leading-7 text-slate-700 dark:text-slate-200">{profile.statementBn}</p> : null}<div className="mt-6 flex flex-wrap gap-3">{profile.facebookUrl ? <a href={profile.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label="Facebook profile" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><Facebook className="h-4 w-4" />Facebook</a> : null}{profile.email ? <a href={`mailto:${profile.email}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><Mail className="h-4 w-4" />Email</a> : null}{profile.whatsappUrl ? <a href={profile.whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><MessageCircle className="h-4 w-4" />WhatsApp</a> : null}</div></div></div></article></main>
}
