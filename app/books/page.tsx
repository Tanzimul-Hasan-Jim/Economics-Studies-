import { ArrowLeft, BookOpen } from "lucide-react"
import Link from "next/link"
import { cookies } from "next/headers"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { BookCover } from "@/components/book-cover"
import { BookListingInfo } from "@/components/book-listing-info"
import { academicLevelLabel, normalizeAcademicLevel } from "@/lib/academic-level"

export const dynamic = "force-dynamic"

const demoBooks = [
  { id: "demo-economics-basics", title: "অর্থনীতির সহজ পাঠ", author: "Economics Studies Editorial", description: "অর্থনীতির মৌলিক ধারণা, উদাহরণ ও অনুশীলন নিয়ে শিক্ষার্থীবান্ধব একটি গাইড।", category: "Economics", level: "HSC", edition: "Sample edition", language: "বাংলা", format: "Printed", price: 420, discount: 25, rating: 4.8, reviewCount: 24, inStock: true, image: "", pdfUrl: "", published: true },
  { id: "demo-bangladesh-economy", title: "বাংলাদেশের অর্থনীতি", author: "Economics Studies Editorial", description: "বাংলাদেশের অর্থনীতি, উন্নয়ন ও নীতির গুরুত্বপূর্ণ বিষয়গুলোর একটি সংক্ষিপ্ত পরিচিতি।", category: "Development Economics", level: "Honours", edition: "Sample edition", language: "বাংলা", format: "Digital", price: 350, discount: 15, rating: 4.7, reviewCount: 18, inStock: true, image: "", pdfUrl: "", published: true },
  { id: "demo-research-toolkit", title: "গবেষণা পদ্ধতি: হাতে-কলমে", author: "Economics Studies Editorial", description: "গবেষণা প্রশ্ন থেকে তথ্য বিশ্লেষণ পর্যন্ত ধাপে ধাপে শেখার জন্য একটি প্র্যাকটিক্যাল workbook।", category: "Research Methods", level: "Masters", edition: "Sample edition", language: "বাংলা", format: "Printed", price: 520, discount: 0, rating: 0, reviewCount: 0, inStock: true, image: "", pdfUrl: "", published: true },
]

export default async function BooksPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level: requestedLevel } = await searchParams
  const selectedLevel = requestedLevel?.trim()
  const selectedAcademicLevel = normalizeAcademicLevel(selectedLevel)
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const allBooks = (await getLandingPageSettings()).books
  const matchesLevel = (bookLevel: string) => !selectedLevel || Boolean(selectedAcademicLevel && normalizeAcademicLevel(bookLevel) === selectedAcademicLevel)
  const books = allBooks.filter((book) => book.published && matchesLevel(book.level))
  const isDemo = allBooks.length === 0
  const hasUnpublishedBooks = allBooks.some((book) => !book.published)
  const visibleBooks = isDemo
    ? demoBooks.filter((book) => matchesLevel(book.level))
    : books
  const displayedLevel = selectedAcademicLevel ? academicLevelLabel(selectedAcademicLevel, language) : selectedLevel

  return <main className="min-h-screen bg-[#f7f6f2] px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-8">
    <div className="mx-auto max-w-7xl">
      <Link href="/courses" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white"><ArrowLeft className="h-4 w-4"/>Back to courses</Link>
      <header className="mb-8 mt-7 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-700 dark:text-indigo-300">Economics Studies · Book shelf</p><h1 className="mt-2 font-serif text-4xl font-black tracking-tight sm:text-5xl">Books to help you move forward.</h1><p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">Study guides and thoughtful reads for SSC, HSC, Honours and Masters.</p></div>
        {selectedLevel ? <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{displayedLevel}</span> : null}
      </header>
      {isDemo ? <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100"><strong>Sample shelf.</strong> These demo listings show how books will appear. Add and publish your own books from the admin dashboard.</div> : hasUnpublishedBooks && !books.length ? <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">Books have been saved, but none are published yet. The published catalog will appear here when available.</div> : null}
      {visibleBooks.length ? <div className="grid grid-cols-1 gap-x-3 gap-y-5 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-6 lg:grid-cols-4 xl:grid-cols-5">
        {visibleBooks.map((book) => {
          const finalPrice = Math.round(book.price * (100 - book.discount) / 100)
          const detail = `/books/${encodeURIComponent(book.id)}`
          const cardContent = <>
            <div className="relative mx-auto w-full max-w-[220px] transition duration-300 group-hover:-translate-y-1">
              <BookCover title={book.title} author={book.author} category={book.category} level={book.level} edition={book.edition} image={book.image} />
            </div>
            <BookListingInfo title={book.title} price={finalPrice} language={language} />
          </>
          return isDemo
            ? <article key={book.id} className="mx-auto flex h-full w-full max-w-[220px] min-w-0 flex-col">{cardContent}</article>
            : <Link key={book.id} data-testid="book-product-card" href={detail} className="group mx-auto flex h-full w-full max-w-[220px] min-w-0 flex-col rounded-xl outline-none transition duration-200 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#D4AF57] focus-visible:ring-offset-4 focus-visible:ring-offset-[#f7f6f2] dark:focus-visible:ring-offset-slate-950">{cardContent}</Link>
        })}
      </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center dark:border-slate-700 dark:bg-slate-900"><BookOpen className="mx-auto h-10 w-10 text-indigo-700 dark:text-indigo-300"/><h2 className="mt-4 font-serif text-2xl font-bold">{selectedLevel ? `No ${selectedLevel} books are available yet` : hasUnpublishedBooks ? "No books are published yet" : "Books are being prepared"}</h2></div>}
    </div>
  </main>
}
