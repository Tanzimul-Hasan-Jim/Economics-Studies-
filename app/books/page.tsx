import { ArrowLeft, ArrowRight, BookOpen, Star, Truck } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"

export const dynamic = "force-dynamic"

const demoBooks = [
  { id: "demo-economics-basics", title: "অর্থনীতির সহজ পাঠ", author: "Economics Studies Editorial", description: "অর্থনীতির মৌলিক ধারণা, উদাহরণ ও অনুশীলন নিয়ে শিক্ষার্থীবান্ধব একটি গাইড।", category: "Economics", level: "HSC", edition: "Sample edition", language: "বাংলা", format: "Printed", price: 420, discount: 25, rating: 4.8, reviewCount: 24, inStock: true, image: "", pdfUrl: "", published: true },
  { id: "demo-bangladesh-economy", title: "বাংলাদেশের অর্থনীতি", author: "Economics Studies Editorial", description: "বাংলাদেশের অর্থনীতি, উন্নয়ন ও নীতির গুরুত্বপূর্ণ বিষয়গুলোর একটি সংক্ষিপ্ত পরিচিতি।", category: "Development Economics", level: "Honours", edition: "Sample edition", language: "বাংলা", format: "Digital", price: 350, discount: 15, rating: 4.7, reviewCount: 18, inStock: true, image: "", pdfUrl: "", published: true },
  { id: "demo-research-toolkit", title: "গবেষণা পদ্ধতি: হাতে-কলমে", author: "Economics Studies Editorial", description: "গবেষণা প্রশ্ন থেকে তথ্য বিশ্লেষণ পর্যন্ত ধাপে ধাপে শেখার জন্য একটি প্র্যাকটিক্যাল workbook।", category: "Research Methods", level: "Masters", edition: "Sample edition", language: "বাংলা", format: "Printed", price: 520, discount: 0, rating: 0, reviewCount: 0, inStock: true, image: "", pdfUrl: "", published: true },
]

export default async function BooksPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level: requestedLevel } = await searchParams
  const selectedLevel = requestedLevel?.trim()
  const books = (await getLandingPageSettings()).books.filter((book) => book.published && (!selectedLevel || book.level.toLowerCase().includes(selectedLevel.toLowerCase())))
  const isDemo = books.length === 0
  const visibleBooks = isDemo
    ? demoBooks.filter((book) => !selectedLevel || book.level.toLowerCase().includes(selectedLevel.toLowerCase()))
    : books

  return <main className="min-h-screen bg-[#f7f6f2] px-4 py-8 text-slate-900 sm:px-8">
    <div className="mx-auto max-w-7xl">
      <Link href="/courses" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950"><ArrowLeft className="h-4 w-4"/>Back to courses</Link>
      <header className="mb-8 mt-7 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div><p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-700">Economics Studies · Book shelf</p><h1 className="mt-2 font-serif text-4xl font-black tracking-tight sm:text-5xl">Books to help you move forward.</h1><p className="mt-3 max-w-2xl text-slate-600">Study guides and thoughtful reads for SSC, HSC, Honours and Masters.</p></div>
        {selectedLevel ? <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-800">{selectedLevel}</span> : null}
      </header>
      {isDemo ? <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-950"><strong>Sample shelf.</strong> These demo listings show how books will appear. Add and publish your own books from the admin dashboard.</div> : null}
      {visibleBooks.length ? <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
        {visibleBooks.map((book) => {
          const finalPrice = Math.round(book.price * (100 - book.discount) / 100)
          const detail = `/books/${encodeURIComponent(book.id)}`
          const content = <>
            <div className="relative mx-auto aspect-[4/5] w-full max-w-[290px] overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-slate-100 to-slate-200 shadow-[0_10px_24px_-14px_rgba(15,23,42,0.55)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[0_16px_30px_-14px_rgba(15,23,42,0.4)]">
              {book.image ? <Image src={googleDriveImageUrlFromShareLink(book.image) ?? book.image} alt={`${book.title} cover`} fill sizes="(max-width: 640px) 45vw, 290px" unoptimized className="object-cover"/> : <div className={`relative flex h-full flex-col justify-between overflow-hidden p-4 text-white ${book.level === "HSC" ? "bg-gradient-to-br from-cyan-800 via-blue-900 to-indigo-950" : book.level === "Honours" ? "bg-gradient-to-br from-violet-700 via-indigo-900 to-slate-950" : book.level === "Masters" ? "bg-gradient-to-br from-amber-600 via-orange-900 to-slate-950" : "bg-gradient-to-br from-emerald-700 via-teal-900 to-slate-950"}`}><div className="absolute -right-12 top-10 h-40 w-40 rounded-full border border-white/20"/><div className="absolute -right-5 top-16 h-28 w-28 rounded-full border border-white/20"/><div className="relative flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.2em] text-white/70"><BookOpen className="h-4 w-4"/>Economics Studies</div><div className="relative"><span className="text-[9px] font-bold uppercase tracking-[0.2em] text-amber-200">{book.category}</span><h2 className="mt-2 font-serif text-xl font-black leading-tight sm:text-2xl">{book.title}</h2><p className="mt-2 text-[11px] text-white/75">{book.author}</p></div><span className="relative border-t border-white/20 pt-2 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/60">{book.level} · {book.edition || "Study guide"}</span></div>}
              {isDemo ? <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-indigo-800 shadow">Sample</span> : null}
              {!isDemo && book.discount > 0 ? <span className="absolute -left-1 top-3 rounded-r-full bg-rose-600 px-3 py-1.5 text-xs font-black text-white shadow-md"><span className="block text-base leading-none">{book.discount}%</span><span className="text-[9px] uppercase">off</span></span> : null}
              {!isDemo && book.discount === 0 ? <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-700 shadow">{book.format}</span> : null}
            </div>
            <div className="mx-auto mt-3 max-w-[290px] px-0.5">
              <p className="truncate text-[10px] font-bold uppercase tracking-[0.15em] text-indigo-700">{book.category}{book.level ? ` · ${book.level}` : ""}</p>
              <h2 className="mt-1 line-clamp-2 min-h-10 font-serif text-base font-bold leading-5 text-slate-950 sm:text-lg">{book.title}</h2>
              <p className="mt-0.5 truncate text-xs text-slate-500">{book.author}{book.edition ? ` · ${book.edition}` : ""}</p>
              {(book.rating > 0 || book.reviewCount > 0) ? <div className="mt-2 flex items-center gap-1 text-amber-500" aria-label={`Rated ${book.rating} out of 5`}><span className="flex">{Array.from({ length: 5 }, (_, i) => <Star key={i} className={`h-3.5 w-3.5 ${i < Math.round(book.rating) ? "fill-current" : "text-slate-300"}`}/>)}</span><span className="ml-1 text-xs text-slate-600">{book.rating > 0 ? book.rating.toFixed(1) : ""}{book.reviewCount > 0 ? ` (${book.reviewCount})` : ""}</span></div> : <div className="mt-2 h-[18px]"/>}
              <p className={`mt-1 flex items-center gap-1.5 text-xs font-semibold ${book.inStock ? "text-emerald-700" : "text-rose-700"}`}><Truck className="h-4 w-4"/>{book.inStock ? "Available to order" : "Currently unavailable"}</p>
              <div className="mt-2 flex items-baseline gap-2"><span className="text-lg font-black">৳{finalPrice.toLocaleString("en-BD")}</span>{book.discount > 0 ? <del className="text-xs text-slate-500">৳{book.price.toLocaleString("en-BD")}</del> : null}</div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-indigo-800">View book <ArrowRight className="h-3.5 w-3.5"/></span>
            </div>
          </>
          return isDemo
            ? <article key={book.id} className="group min-w-0">{content}</article>
            : <Link key={book.id} href={detail} className="group min-w-0">{content}</Link>
        })}
      </div> : <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center"><BookOpen className="mx-auto h-10 w-10 text-indigo-700"/><h2 className="mt-4 font-serif text-2xl font-bold">{selectedLevel ? `No ${selectedLevel} books are available yet` : "Books are being prepared"}</h2></div>}
    </div>
  </main>
}
