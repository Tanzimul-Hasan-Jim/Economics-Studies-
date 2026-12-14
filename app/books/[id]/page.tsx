import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { cookies } from "next/headers"
import { ArrowLeft } from "lucide-react"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getCurrentUser } from "@/lib/auth"
import { BookPurchase } from "@/components/book-purchase"
import { BookCover } from "@/components/book-cover"
import { academicLevelLabel, normalizeAcademicLevel } from "@/lib/academic-level"
import { publicSiteUrl } from "@/lib/public-site-url"
import { absolutePublicUrl, breadcrumbJsonLd } from "@/lib/seo"
import { StructuredData } from "@/components/structured-data"
import { buildSocialPreview } from "@/lib/social-share"
import { publicRealInstructorProfiles } from "@/lib/public-community"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params
  const book = (await getLandingPageSettings()).books.find((item) => item.id === id && item.published)
  if (!book) return { title: "Book not found", robots: { index: false, follow: false } }
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const title = book.title
  const description = book.description || (language === "bn" ? `${book.category} বিষয়ে ${book.title} বইটি দেখুন।` : `Explore ${book.title}, an economics book in ${book.category}.`)
  const url = `${publicSiteUrl()}/books/${encodeURIComponent(book.id)}`
  const social = buildSocialPreview(await getLandingPageSettings(), language, { title: `${title} | BD Economics`, description, url, image: book.image, imageAlt: title })
  return {
    title: { absolute: social.title },
    description: social.description,
    alternates: { canonical: url },
    openGraph: social.openGraph,
    twitter: social.twitter,
  }
}

export default async function BookDetailPage({ params }: Params) {
  const { id } = await params
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const settings = await getLandingPageSettings()
  const book = settings.books.find((item) => item.id === id && item.published)
  if (!book) notFound()
  const associatedInstructor = settings.instructorsEnabled
    ? publicRealInstructorProfiles(settings.instructors).find((profile) => profile.bookIds.includes(book.id)) ?? null
    : null
  const user = await getCurrentUser()
  const price = Math.round(book.price * (100 - book.discount) / 100)
  const normalizedLevel = normalizeAcademicLevel(book.level)
  const displayedLevel = normalizedLevel ? academicLevelLabel(normalizedLevel, language) : book.level
  const siteUrl = publicSiteUrl()
  const image = absolutePublicUrl(book.image, siteUrl)
  const bookSchema = {
    "@context": "https://schema.org",
    "@type": "Book",
    name: book.title,
    description: book.description,
    ...(book.author ? { author: { "@type": "Person", name: book.author } } : {}),
    ...(book.language ? { inLanguage: book.language } : {}),
    ...(image ? { image } : {}),
    url: `${siteUrl}/books/${encodeURIComponent(book.id)}`,
    offers: { "@type": "Offer", price: String(price), priceCurrency: "BDT", availability: book.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock", url: `${siteUrl}/books/${encodeURIComponent(book.id)}` },
  }
  const breadcrumbs = breadcrumbJsonLd(siteUrl, [
    { name: language === "bn" ? "হোম" : "Home", path: "/" },
    { name: language === "bn" ? "বই" : "Books", path: "/books" },
    { name: book.title, path: `/books/${encodeURIComponent(book.id)}` },
  ])
  return <main className="min-h-screen bg-[#f5f1e8] px-4 py-8 text-stone-900 dark:bg-slate-950 dark:text-slate-100 sm:px-8"><StructuredData data={[bookSchema, breadcrumbs]} /><div className="mx-auto max-w-6xl"><Link href="/books" className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white"><ArrowLeft className="h-4 w-4"/>All books</Link><article className="mt-8 grid items-start gap-8 rounded-3xl border border-stone-200 bg-white/70 p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900/80 sm:p-9 lg:grid-cols-[minmax(260px,0.8fr)_1.2fr]"><BookCover title={book.title} author={book.author} category={book.category} level={book.level} edition={book.edition} image={book.image} size="detail"/><div className="pt-2 lg:pt-8"><p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-800 dark:text-amber-300">{book.category}{book.level ? ` · ${displayedLevel}` : ""}</p><h1 className="mt-3 font-serif text-4xl font-black leading-tight sm:text-5xl">{book.title}</h1><p className="mt-3 text-lg text-stone-600 dark:text-slate-300">{book.author}{book.edition ? ` · ${book.edition}` : ""}</p><div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-amber-100 px-3 py-1.5 dark:bg-amber-950 dark:text-amber-200">{book.format}</span><span className="rounded-full bg-stone-100 px-3 py-1.5 dark:bg-slate-800 dark:text-slate-200">{book.language}</span>{book.edition ? <span className="rounded-full bg-stone-100 px-3 py-1.5 dark:bg-slate-800 dark:text-slate-200">{book.edition}</span> : null}<span className={book.inStock ? "rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "rounded-full bg-rose-100 px-3 py-1.5 text-rose-800 dark:bg-rose-950 dark:text-rose-200"}>{book.inStock ? language === "bn" ? "অর্ডার করা যাবে" : "Available to order" : language === "bn" ? "এখন অর্ডার করা যাচ্ছে না" : "Currently unavailable"}</span></div><p className="mt-8 whitespace-pre-line text-base leading-8 text-stone-700 dark:text-slate-200">{book.description}</p>{associatedInstructor ? <Link href={`/instructors/${encodeURIComponent(associatedInstructor.slug)}`} className="mt-6 block rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm font-semibold text-slate-800 transition hover:border-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100">{language === "bn" ? "এই বইয়ের শিক্ষক পরিচিতি দেখুন:" : "Meet the instructor associated with this book:"} <span className="text-amber-800 dark:text-amber-300">{language === "bn" ? associatedInstructor.nameBn || associatedInstructor.nameEn : associatedInstructor.nameEn}</span></Link> : null}<div className="mt-8 flex items-baseline gap-3"><span className="text-3xl font-black">৳{price.toLocaleString("en-BD")}</span>{book.discount ? <del className="text-stone-500 dark:text-slate-400">৳{book.price.toLocaleString("en-BD")}</del> : null}{book.discount ? <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200">{book.discount}% off</span> : null}</div><BookPurchase bookId={book.id} bookTitle={book.title} price={book.price} discount={book.discount} student={user?.role === "STUDENT" ? { name: user.name, email: user.email, phoneNumber: user.phoneNumber } : null}/></div></article></div></main>
}
