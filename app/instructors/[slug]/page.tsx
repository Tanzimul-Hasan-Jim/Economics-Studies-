import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { Award, BookOpen, Facebook, GraduationCap, Linkedin, Mail, MessageCircle, PlayCircle, Youtube } from "lucide-react"
import { StructuredData } from "@/components/structured-data"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getPublicCourses } from "@/lib/course-store"
import { instructorFreePreviewCourses, instructorPublishedBooks, instructorPublishedCourses, publicRealInstructorProfiles } from "@/lib/public-community"
import { publicSiteUrl } from "@/lib/public-site-url"
import { buildSocialPreview } from "@/lib/social-share"
import { ShareProfileButton } from "@/components/share-profile-button"
import { breadcrumbJsonLd } from "@/lib/seo"

function localized(primary: string, secondary: string, language: "en" | "bn") {
  return language === "bn" ? secondary || primary : primary || secondary
}

function listLines(value: string) {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const settings = await getLandingPageSettings()
  const profile = settings.instructorsEnabled ? publicRealInstructorProfiles(settings.instructors).find((entry) => entry.slug === slug) ?? null : null
  if (!profile) notFound()
  const bn = (await cookies()).get("economics-language")?.value === "bn"
  const name = bn ? profile.nameBn || profile.nameEn : profile.nameEn
  const role = localized(profile.designationEn, profile.designationBn, bn ? "bn" : "en")
  const biography = localized(profile.biographyEn, profile.biographyBn, bn ? "bn" : "en")
  const statement = localized(profile.statementEn, profile.statementBn, bn ? "bn" : "en")
  const title = `${name}${role ? ` — ${role}` : ""} | BD Economics`
  const description = (biography || statement || role || (bn ? `BD Economics-এর শিক্ষক ${name}-এর পেশাগত পরিচিতি।` : `Professional profile of ${name}, an instructor at BD Economics.`)).slice(0, 300)
  const canonical = `${publicSiteUrl()}/instructors/${encodeURIComponent(profile.slug)}`
  const social = buildSocialPreview(settings, bn ? "bn" : "en", { title, description, url: canonical, image: profile.imageUrl, imageAlt: name, type: "profile" })
  return {
    title: { absolute: social.title }, description: social.description,
    alternates: { canonical },
    openGraph: social.openGraph,
    twitter: social.twitter,
    robots: { index: true, follow: true },
  }
}

export default async function InstructorProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [settings, allCourses, cookieStore] = await Promise.all([getLandingPageSettings(), getPublicCourses(), cookies()])
  if (!settings.instructorsEnabled) notFound()
  const profile = publicRealInstructorProfiles(settings.instructors).find((item) => item.slug === slug)
  if (!profile) notFound()
  const language = cookieStore.get("economics-language")?.value === "bn" ? "bn" : "en"
  const bn = language === "bn"
  const name = bn ? profile.nameBn || profile.nameEn : profile.nameEn
  const designation = localized(profile.designationEn, profile.designationBn, language)
  const statement = localized(profile.statementEn, profile.statementBn, language)
  const qualifications = localized(profile.qualificationsEn, profile.qualificationsBn, language)
  const institutions = localized(profile.institutionsEn, profile.institutionsBn, language)
  const experience = localized(profile.experienceEn, profile.experienceBn, language)
  const expertise = listLines(localized(profile.expertiseEn, profile.expertiseBn, language))
  const biography = localized(profile.biographyEn, profile.biographyBn, language)
  const achievements = listLines(localized(profile.achievementsEn, profile.achievementsBn, language))
  const courses = instructorPublishedCourses(profile, allCourses)
  const books = instructorPublishedBooks(profile, settings.books)
  const freeCourses = instructorFreePreviewCourses(courses)
  const canonical = `${publicSiteUrl()}/instructors/${encodeURIComponent(profile.slug)}`
  const organizationId = `${publicSiteUrl()}/#organization`
  const structured = {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: `${name} | BD Economics`,
    url: canonical,
    mainEntity: {
      "@type": "Person",
      "@id": `${canonical}#person`,
      name: profile.nameEn,
      ...(profile.nameBn ? { alternateName: profile.nameBn } : {}),
      ...(profile.designationEn ? { jobTitle: profile.designationEn } : {}),
      ...(biography || statement ? { description: biography || statement } : {}),
      ...(profile.imageUrl ? { image: /^https:\/\//i.test(profile.imageUrl) ? profile.imageUrl : `${publicSiteUrl()}${profile.imageUrl}` } : {}),
      ...(institutions ? { alumniOf: institutions.split(/\r?\n/).map((institution) => institution.trim()).filter(Boolean) } : {}),
      ...(qualifications ? { hasCredential: qualifications.split(/\r?\n/).map((credential) => ({ "@type": "EducationalOccupationalCredential", credentialCategory: credential.trim() })).filter((credential) => credential.credentialCategory) } : {}),
      ...(expertise.length ? { knowsAbout: expertise } : {}),
      ...([profile.facebookUrl, profile.youtubeUrl, profile.linkedInUrl].filter(Boolean).length ? { sameAs: [profile.facebookUrl, profile.youtubeUrl, profile.linkedInUrl].filter(Boolean) } : {}),
      worksFor: { "@id": organizationId },
      ...(profile.contactConsent && profile.email ? { email: profile.email } : {}),
      ...((courses.length || books.length) ? { subjectOf: [
        ...courses.map((course) => ({ "@type": "Course", name: course.title, url: `${publicSiteUrl()}/courses/${encodeURIComponent(course.id)}` })),
        ...books.map((book) => ({ "@type": "Book", name: book.title, url: `${publicSiteUrl()}/books/${encodeURIComponent(book.id)}` })),
      ] } : {}),
    },
  }
  const sectionTitle = (en: string, bnText: string) => bn ? bnText : en

  return <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
    <StructuredData data={[structured, breadcrumbJsonLd(publicSiteUrl(), [{ name: bn ? "হোম" : "Home", path: "/" }, { name: bn ? "শিক্ষকবৃন্দ" : "Instructors", path: "/instructors" }, { name, path: `/instructors/${encodeURIComponent(profile.slug)}` }])]} />
    <nav aria-label={bn ? "ব্রেডক্রাম্ব" : "Breadcrumb"} className="mb-6 text-sm text-slate-500"><Link className="hover:text-amber-700" href="/about">{bn ? "পরিচিতি" : "About BD Economics"}</Link><span aria-hidden="true"> / </span><span>{name}</span></nav>
    <article className="overflow-hidden rounded-3xl border border-amber-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="grid sm:grid-cols-[minmax(240px,0.8fr)_1.2fr]">
        {profile.imageUrl ? <div className="relative min-h-72 bg-slate-900"><Image unoptimized src={profile.imageUrl} alt={name + (designation ? ` — ${designation}` : "")} fill sizes="(max-width: 640px) 100vw, 40vw" className="object-cover" /></div> : null}
        <div className="flex flex-col justify-center p-6 sm:p-9">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300">{sectionTitle("BD Economics Instructor", "BD Economics-এর শিক্ষক")}</p>
          <h1 className="mt-3 text-3xl font-black text-slate-950 dark:text-white">{name}</h1>
          {profile.nameBn && language !== "bn" ? <p lang="bn" className="mt-1 text-xl font-semibold text-slate-700 dark:text-slate-200">{profile.nameBn}</p> : null}
          {designation ? <p className="mt-3 text-base font-semibold text-slate-600 dark:text-slate-300">{designation}</p> : null}
          {statement ? <p className="mt-5 leading-7 text-slate-700 dark:text-slate-200">{statement}</p> : null}
          {profile.contactConsent || profile.youtubeUrl ? <div className="mt-6 flex flex-wrap gap-3">
            {profile.contactConsent && profile.facebookUrl ? <a href={profile.facebookUrl} target="_blank" rel="noopener noreferrer" aria-label={`${name} Facebook`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><Facebook className="h-4 w-4" />Facebook</a> : null}
            {profile.contactConsent && profile.email ? <a href={`mailto:${profile.email}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><Mail className="h-4 w-4" />Email</a> : null}
            {profile.contactConsent && profile.whatsappUrl ? <a href={profile.whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><MessageCircle className="h-4 w-4" />WhatsApp</a> : null}
            {profile.youtubeUrl ? <a href={profile.youtubeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><Youtube className="h-4 w-4" />YouTube</a> : null}
            {profile.contactConsent && profile.linkedInUrl ? <a href={profile.linkedInUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white"><Linkedin className="h-4 w-4" />LinkedIn</a> : null}
          </div> : null}
          <div className="mt-4"><ShareProfileButton title={`${name} | BD Economics`} label={sectionTitle("Share Profile", "প্রোফাইল শেয়ার করুন")} copiedLabel={sectionTitle("Link copied", "লিংক কপি হয়েছে")} errorLabel={sectionTitle("Could not share link", "লিংক শেয়ার করা যায়নি")} /></div>
        </div>
      </div>
      <div className="space-y-8 border-t border-slate-100 p-6 dark:border-slate-800 sm:p-9">
        {biography ? <section><h2 className="text-xl font-bold text-slate-950 dark:text-white">{sectionTitle("Professional biography", "পেশাগত জীবনী")}</h2><p className="mt-3 whitespace-pre-line leading-7 text-slate-700 dark:text-slate-200">{biography}</p></section> : null}
        {qualifications ? <section><h2 className="flex items-center gap-2 text-xl font-bold text-slate-950 dark:text-white"><GraduationCap className="h-5 w-5 text-amber-600" />{sectionTitle("Academic qualifications", "শিক্ষাগত যোগ্যতা")}</h2><p className="mt-3 whitespace-pre-line leading-7 text-slate-700 dark:text-slate-200">{qualifications}</p></section> : null}
        {institutions ? <section><h2 className="text-xl font-bold text-slate-950 dark:text-white">{sectionTitle("Educational institutions", "শিক্ষাপ্রতিষ্ঠান")}</h2><p className="mt-3 whitespace-pre-line leading-7 text-slate-700 dark:text-slate-200">{institutions}</p></section> : null}
        {experience ? <section><h2 className="text-xl font-bold text-slate-950 dark:text-white">{sectionTitle("Teaching experience", "শিক্ষকতার অভিজ্ঞতা")}</h2><p className="mt-3 whitespace-pre-line leading-7 text-slate-700 dark:text-slate-200">{experience}</p></section> : null}
        {expertise.length ? <section><h2 className="text-xl font-bold text-slate-950 dark:text-white">{sectionTitle("Subject expertise", "বিষয়ভিত্তিক দক্ষতা")}</h2><ul className="mt-3 flex flex-wrap gap-2">{expertise.map((item) => <li key={item} className="rounded-full bg-amber-50 px-3 py-1.5 text-sm font-medium text-slate-800 dark:bg-slate-800 dark:text-slate-100">{item}</li>)}</ul></section> : null}
        {achievements.length ? <section className="rounded-2xl border border-amber-300 bg-gradient-to-br from-amber-50 to-white p-5 dark:border-amber-700/70 dark:from-amber-950/40 dark:to-slate-900 sm:p-6"><h2 className="flex items-center gap-2 text-xl font-bold text-slate-950 dark:text-white"><Award className="h-5 w-5 text-amber-600 dark:text-amber-300" />{sectionTitle("Academic Excellence & Achievements", "শিক্ষাগত উৎকর্ষ ও অর্জন")}</h2><ul className="mt-3 list-inside list-disc space-y-2 font-medium leading-7 text-slate-800 dark:text-slate-100">{achievements.map((item) => <li key={item}>{item}</li>)}</ul></section> : null}
        {courses.length ? <section><h2 className="text-xl font-bold text-slate-950 dark:text-white">{sectionTitle("Courses", "কোর্সসমূহ")}</h2><ul className="mt-3 grid gap-3 sm:grid-cols-2">{courses.map((course) => <li key={course.id}><Link className="block rounded-xl border border-slate-200 p-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white" href={`/courses/${encodeURIComponent(course.id)}`}>{localized(course.localized?.title?.en ?? course.title, course.localized?.title?.bn ?? "", language)}</Link></li>)}</ul></section> : null}
        {books.length ? <section><h2 className="flex items-center gap-2 text-xl font-bold text-slate-950 dark:text-white"><BookOpen className="h-5 w-5 text-amber-600" />{sectionTitle("Books", "বই")}</h2><ul className="mt-3 grid gap-3 sm:grid-cols-2">{books.map((book) => <li key={book.id}><Link className="block rounded-xl border border-slate-200 p-4 font-semibold text-slate-800 hover:border-amber-500 dark:border-slate-700 dark:text-white" href={`/books/${encodeURIComponent(book.id)}`}>{book.title}</Link></li>)}</ul></section> : null}
        {freeCourses.length ? <section><h2 className="flex items-center gap-2 text-xl font-bold text-slate-950 dark:text-white"><PlayCircle className="h-5 w-5 text-emerald-600" />{sectionTitle("Free demo classes", "বিনামূল্যের ডেমো ক্লাস")}</h2><ul className="mt-3 space-y-2">{freeCourses.map((course) => <li key={course.id}><Link className="font-semibold text-emerald-800 underline decoration-emerald-300 underline-offset-4 dark:text-emerald-300" href={`/courses/${encodeURIComponent(course.id)}#free-preview-heading`}>{localized(course.localized?.title?.en ?? course.title, course.localized?.title?.bn ?? "", language)}</Link></li>)}</ul></section> : null}
      </div>
    </article>
  </main>
}
