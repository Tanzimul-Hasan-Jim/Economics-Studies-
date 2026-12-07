import { BookOpen, ArrowLeft } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"

export const dynamic = "force-dynamic"

export default async function BooksPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level: requestedLevel } = await searchParams
  const selectedLevel = requestedLevel?.trim()
  const books = (await getLandingPageSettings()).books.filter((book) => book.published && (!selectedLevel || book.level.toLowerCase().includes(selectedLevel.toLowerCase())))
  return <main className="min-h-screen bg-[#f5f1e8] px-4 py-8 text-stone-900 sm:px-8">
    <div className="mx-auto max-w-7xl"><Link href="/courses" className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-950"><ArrowLeft className="h-4 w-4" />Back to courses</Link>
      <header className="mb-10 mt-8 border-b-2 border-stone-900/15 pb-7"><p className="text-xs font-bold uppercase tracking-[0.25em] text-amber-800">Economics Studies · Bookshop</p><h1 className="mt-3 font-serif text-4xl font-black tracking-tight sm:text-6xl">Books for curious minds.</h1><p className="mt-3 max-w-2xl text-stone-600">Study guides and economics books selected for SSC, HSC, Honours and Masters students.</p></header>
      {selectedLevel ? <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold">{selectedLevel} books</p> : null}
      {books.length ? <div className="grid gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{books.map((book) => {
        const price = Math.round(book.price * (100 - book.discount) / 100)
        return <article key={book.id} className="group"><Link href={`/books/${encodeURIComponent(book.id)}`} className="block"><div className="relative mx-auto aspect-[5/6] max-w-[300px] overflow-hidden rounded-md bg-amber-100 shadow-[7px_9px_0_0_rgba(68,50,28,0.16)] transition duration-300 group-hover:-translate-y-1 group-hover:shadow-[10px_13px_0_0_rgba(68,50,28,0.2)]">{book.image ? <Image src={googleDriveImageUrlFromShareLink(book.image) ?? book.image} alt={`${book.title} cover`} fill sizes="(max-width: 640px) 90vw, 300px" unoptimized className="object-cover" /> : <div className="flex h-full flex-col items-center justify-center bg-gradient-to-br from-amber-200 via-orange-100 to-rose-100 p-6 text-center"><BookOpen className="mb-4 h-10 w-10 text-amber-900"/><span className="font-serif text-2xl font-black">{book.title}</span><span className="mt-2 text-xs uppercase tracking-widest text-amber-900">{book.author}</span></div>}<span className="absolute left-3 top-3 rounded-full bg-[#f5f1e8] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-stone-700 shadow">{book.format}</span></div><div className="mx-auto mt-5 max-w-[300px]"><p className="text-xs font-bold uppercase tracking-[0.16em] text-amber-800">{book.category}{book.level ? ` · ${book.level}` : ""}</p><h2 className="mt-1 font-serif text-2xl font-bold leading-tight">{book.title}</h2><p className="mt-1 text-sm text-stone-600">{book.author}{book.edition ? ` · ${book.edition}` : ""}</p><p className="mt-3 line-clamp-2 text-sm leading-6 text-stone-600">{book.description}</p><div className="mt-4 flex items-baseline gap-2"><span className="text-xl font-black">৳{price.toLocaleString("en-BD")}</span>{book.discount ? <del className="text-sm text-stone-500">৳{book.price.toLocaleString("en-BD")}</del> : null}</div></div></Link></article>
      })}</div> : <div className="rounded-2xl border border-dashed border-stone-300 bg-white/50 p-14 text-center"><BookOpen className="mx-auto h-10 w-10 text-amber-800"/><h2 className="mt-4 font-serif text-2xl font-bold">{selectedLevel ? `No ${selectedLevel} books are available yet` : "New books are on the way"}</h2></div>}
    </div>
  </main>
}
