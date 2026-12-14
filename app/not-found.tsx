import type { Metadata } from "next"
import Link from "next/link"
import { cookies } from "next/headers"
import { BookOpen, Home } from "lucide-react"

export async function generateMetadata(): Promise<Metadata> {
  const isBengali = (await cookies()).get("economics-language")?.value === "bn"
  return {
    title: { absolute: isBengali ? "পৃষ্ঠা পাওয়া যায়নি | BD Economics" : "Page not found | BD Economics" },
    robots: { index: false, follow: true },
  }
}

export default async function NotFoundPage() {
  const isBengali = (await cookies()).get("economics-language")?.value === "bn"
  return (
    <section className="mx-auto flex min-h-[55vh] max-w-3xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="font-serif text-7xl font-bold text-amber-500">404</p>
      <h1 className="mt-4 text-2xl font-black text-slate-950 dark:text-white sm:text-3xl">
        {isBengali ? "পৃষ্ঠা পাওয়া যায়নি" : "Page not found"}
      </h1>
      <p className="mt-3 max-w-xl leading-7 text-slate-600 dark:text-slate-300">
        {isBengali ? "লিংকটি ভুল হতে পারে, অথবা পৃষ্ঠাটি আর প্রকাশিত নেই।" : "This link may be incorrect, or the page may no longer be published."}
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link href="/courses" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-bold text-[#071B36] transition hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500">
          <BookOpen aria-hidden="true" className="h-4 w-4" />{isBengali ? "কোর্স দেখুন" : "Browse courses"}
        </Link>
        <Link href="/about" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:border-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-slate-700 dark:text-white">
          <Home aria-hidden="true" className="h-4 w-4" />{isBengali ? "হোমে ফিরুন" : "Go home"}
        </Link>
      </div>
    </section>
  )
}
