import { notFound } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, BookOpen } from "lucide-react"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { getCurrentUser } from "@/lib/auth"
import { BookPurchase } from "@/components/book-purchase"
import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"

export const dynamic = "force-dynamic"

export default async function BookDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const book = (await getLandingPageSettings()).books.find((item) => item.id === id && item.published)
  if (!book) notFound()
  const user = await getCurrentUser()
  const price = Math.round(book.price * (100 - book.discount) / 100)
  return <main className="min-h-screen bg-[#f5f1e8] px-4 py-8 text-stone-900 dark:bg-slate-950 dark:text-slate-100 sm:px-8"><div className="mx-auto max-w-6xl"><Link href="/books" className="inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-stone-950 dark:text-slate-300 dark:hover:text-white"><ArrowLeft className="h-4 w-4"/>All books</Link><article className="mt-8 grid items-start gap-10 rounded-3xl border border-stone-200 bg-white/70 p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900/80 sm:p-9 lg:grid-cols-[minmax(270px,0.8fr)_1.2fr]"><div className="relative mx-auto aspect-[5/7] w-full max-w-[390px] overflow-hidden rounded-lg bg-amber-100 shadow-[12px_16px_0_0_rgba(68,50,28,0.16)] dark:bg-slate-800">{book.image ? <Image src={googleDriveImageUrlFromShareLink(book.image) ?? book.image} alt={`${book.title} cover`} fill sizes="(max-width: 1024px) 80vw, 390px" unoptimized className="object-cover"/> : <div className="flex h-full flex-col items-center justify-center p-8 text-center"><BookOpen className="mb-5 h-12 w-12 text-amber-900 dark:text-amber-300"/><span className="font-serif text-3xl font-black">{book.title}</span></div>}</div><div className="pt-2 lg:pt-8"><p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-800 dark:text-amber-300">{book.category}{book.level ? ` · ${book.level}` : ""}</p><h1 className="mt-3 font-serif text-4xl font-black leading-tight sm:text-5xl">{book.title}</h1><p className="mt-3 text-lg text-stone-600 dark:text-slate-300">{book.author}{book.edition ? ` · ${book.edition}` : ""}</p><div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold"><span className="rounded-full bg-amber-100 px-3 py-1.5 dark:bg-amber-950 dark:text-amber-200">{book.format}</span><span className="rounded-full bg-stone-100 px-3 py-1.5 dark:bg-slate-800 dark:text-slate-200">{book.language}</span>{book.edition ? <span className="rounded-full bg-stone-100 px-3 py-1.5 dark:bg-slate-800 dark:text-slate-200">{book.edition}</span> : null}</div><p className="mt-8 whitespace-pre-line text-base leading-8 text-stone-700 dark:text-slate-200">{book.description}</p><div className="mt-8 flex items-baseline gap-3"><span className="text-3xl font-black">৳{price.toLocaleString("en-BD")}</span>{book.discount ? <del className="text-stone-500 dark:text-slate-400">৳{book.price.toLocaleString("en-BD")}</del> : null}{book.discount ? <span className="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800 dark:bg-rose-950 dark:text-rose-200">{book.discount}% off</span> : null}</div><BookPurchase bookId={book.id} bookTitle={book.title} price={book.price} discount={book.discount} student={user?.role === "STUDENT" ? { name: user.name, email: user.email, phoneNumber: user.phoneNumber } : null}/></div></article></div></main>
}
