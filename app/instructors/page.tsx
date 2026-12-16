import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { publicRealInstructorProfiles } from "@/lib/public-community"
import { publicSiteUrl } from "@/lib/public-site-url"
import { StructuredData } from "@/components/structured-data"
import { breadcrumbJsonLd } from "@/lib/seo"
import { instructorImageAlt, instructorPublicImageUrl } from "@/lib/instructor-seo"

export const dynamic = "force-dynamic"

async function getProfiles() {
  const settings = await getLandingPageSettings()
  return settings.instructorsEnabled ? publicRealInstructorProfiles(settings.instructors) : []
}

export async function generateMetadata(): Promise<Metadata> {
  const bn = (await cookies()).get("economics-language")?.value === "bn"
  const title = bn ? "আমাদের শিক্ষক | BD Economics" : "Our Instructors | BD Economics"
  const description = bn ? "BD Economics-এর শিক্ষকদের যাচাইকৃত পরিচিতি ও প্রোফাইল দেখুন।" : "Meet the verified instructors who teach with BD Economics."
  const url = `${publicSiteUrl()}/instructors`
  return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { type: "website", title, description, url, siteName: "BD Economics" }, robots: { index: true, follow: true } }
}

export default async function InstructorsIndexPage() {
  const profiles = await getProfiles()
  if (!profiles.length) notFound()
  const bn = (await cookies()).get("economics-language")?.value === "bn"
  const collection = { "@context": "https://schema.org", "@type": "CollectionPage", name: bn ? "BD Economics-এর শিক্ষকবৃন্দ" : "BD Economics Instructors", url: `${publicSiteUrl()}/instructors`, mainEntity: { "@type": "ItemList", itemListElement: profiles.map((profile, index) => ({ "@type": "ListItem", position: index + 1, url: `${publicSiteUrl()}/instructors/${encodeURIComponent(profile.slug)}`, name: profile.nameEn })) } }
  return <><StructuredData data={[collection, breadcrumbJsonLd(publicSiteUrl(), [{ name: bn ? "হোম" : "Home", path: "/" }, { name: bn ? "শিক্ষকবৃন্দ" : "Instructors", path: "/instructors" }])]} /><main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8"><nav className="mb-6 text-sm text-slate-500"><Link href="/about" className="hover:text-amber-700">{bn ? "আমাদের সম্পর্কে" : "About BD Economics"}</Link><span aria-hidden="true"> / </span><span>{bn ? "শিক্ষকবৃন্দ" : "Instructors"}</span></nav><header className="mb-8"><p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">{bn ? "আমাদের অভিজ্ঞ শিক্ষক" : "OUR EXPERIENCED EDUCATORS"}</p><h1 className="mt-2 text-3xl font-black text-slate-950 dark:text-white sm:text-4xl">{bn ? "BD Economics-এর শিক্ষকবৃন্দ" : "Meet the Minds Behind BD Economics"}</h1></header><ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{profiles.map((profile) => { const name = bn && profile.nameBn ? profile.nameBn : profile.nameEn; const designation = bn ? profile.designationBn || profile.designationEn : profile.designationEn || profile.designationBn; const statement = bn ? profile.statementBn || profile.statementEn : profile.statementEn || profile.statementBn; return <li key={profile.id} className="overflow-hidden rounded-3xl border border-amber-200/70 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900"><Link href={`/instructors/${encodeURIComponent(profile.slug)}`} className="group block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"><div className="relative aspect-[4/3] bg-[#0b1929]">{profile.imageUrl ? <Image unoptimized src={instructorPublicImageUrl(profile.imageUrl, publicSiteUrl()) ?? profile.imageUrl} alt={instructorImageAlt(profile, bn ? "bn" : "en")} fill sizes="(max-width: 768px) 90vw, 30vw" className="object-cover" /> : <div className="absolute inset-0 flex items-center justify-center text-amber-300"><span className="text-5xl font-black">{name.slice(0, 1)}</span></div>}</div><div className="p-5"><h2 className="text-xl font-bold text-slate-950 group-hover:text-amber-800 dark:text-white dark:group-hover:text-amber-300">{name}</h2>{designation ? <p className="mt-1 text-sm font-semibold text-slate-600 dark:text-slate-300">{designation}</p> : null}{statement ? <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{statement}</p> : null}<span className="mt-4 inline-flex min-h-10 items-center font-bold text-amber-800 dark:text-amber-300">{bn ? "সম্পূর্ণ পরিচিতি দেখুন" : "View Profile"}</span></div></Link></li> })}</ul></main></>
}
