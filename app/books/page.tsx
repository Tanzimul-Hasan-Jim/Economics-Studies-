import type { Metadata } from "next"
import { cookies } from "next/headers"

import { BooksPageContent } from "@/components/books-page-content"
import { StructuredData } from "@/components/structured-data"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { countAcademicLevels } from "@/lib/academic-level"
import { demoBooks } from "@/lib/demo-books"
import { allowDemoContentFallback } from "@/lib/runtime-safety"
import { publicSiteUrl } from "@/lib/public-site-url"
import { absolutePublicUrl } from "@/lib/seo"

export async function generateMetadata(): Promise<Metadata> {
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const title = language === "bn" ? "অর্থনীতি বিষয়ক বই ও PDF নোট | BD Economics" : "Economics Books and PDF Notes | BD Economics"
  const description = language === "bn"
    ? "বাংলাদেশের SSC, HSC, অনার্স ও মাস্টার্স শিক্ষার্থীদের জন্য প্রকাশিত অর্থনীতি বিষয়ক বই ও PDF নোট দেখুন।"
    : "Browse published economics books and PDF study notes for SSC, HSC, Honours and Masters learners in Bangladesh."
  const url = `${publicSiteUrl()}/books`
  return { title: { absolute: title }, description, alternates: { canonical: url }, openGraph: { type: "website", title, description, url, siteName: "BD Economics", images: [`${publicSiteUrl()}/social-share.png`] }, twitter: { card: "summary_large_image", title, description, images: [`${publicSiteUrl()}/social-share.png`] } }
}

export const dynamic = "force-dynamic"

export default async function BooksPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level: selectedLevel } = await searchParams
  const allBooks = (await getLandingPageSettings()).books
  const isDemo = allowDemoContentFallback() && allBooks.length === 0
  const hasUnpublishedBooks = allBooks.some((book) => !book.published)
  const publicBooks = isDemo ? demoBooks : allBooks.filter((book) => book.published)
  const academicLevelCounts = countAcademicLevels(publicBooks.map((book) => ({ level: book.level })))
  const siteUrl = publicSiteUrl()
  const bookList = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Published economics books",
    itemListElement: publicBooks.slice(0, 20).map((book, index) => ({
      "@type": "ListItem",
      position: index + 1,
      item: {
        "@type": "Book",
        name: book.title,
        author: book.author ? { "@type": "Person", name: book.author } : undefined,
        url: `${siteUrl}/books/${encodeURIComponent(book.id)}`,
        inLanguage: book.language,
        image: absolutePublicUrl(book.image, siteUrl),
      },
    })),
  }

  return <>
    <StructuredData data={bookList} />
    <noscript>
      <section className="mx-auto max-w-6xl px-4 py-6" aria-label="Published books">
        <h1>Economics books and PDF notes for learners in Bangladesh</h1>
        <ul>{publicBooks.slice(0, 8).map((book) => <li key={book.id}><a href={`/books/${encodeURIComponent(book.id)}`}>{book.title}</a>{book.description ? ` — ${book.description}` : ""}</li>)}</ul>
      </section>
    </noscript>
    <BooksPageContent books={[]} isDemo={isDemo} hasUnpublishedBooks={hasUnpublishedBooks} selectedLevel={selectedLevel?.trim()} academicLevelCounts={academicLevelCounts} />
  </>
}
