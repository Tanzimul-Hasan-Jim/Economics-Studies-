"use client"

import Link from "next/link"
import { ArrowLeft, BookOpen, ChevronRight, Award, BookOpenCheck, GraduationCap, Landmark, Sparkles, type LucideIcon } from "lucide-react"

import { BookProductCard } from "@/components/book-product-card"
import { useLanguage } from "@/components/language-provider"
import { academicLevelLabel, normalizeAcademicLevel, type AcademicLevel } from "@/lib/academic-level"
import { topStudentClasses, academicLevelForTopStudentClass, type TopStudentClass } from "@/lib/course-audience"

export type BookShelfEntry = {
  id: string
  title: string
  author: string
  category: string
  level: string
  edition: string
  image: string
  price: number
  discount: number
}

type BooksPageContentProps = {
  books: BookShelfEntry[]
  isDemo: boolean
  hasUnpublishedBooks: boolean
  selectedLevel?: string
  academicLevelCounts: Record<AcademicLevel, number>
}

const classIcons: Record<TopStudentClass, LucideIcon> = { HSC: GraduationCap, SSC: BookOpenCheck, Honours: Landmark, Masters: Award }

const demoTitles: Record<string, string> = {
  "demo-economics-basics": "Economics Made Simple",
  "demo-bangladesh-economy": "Bangladesh Economy",
  "demo-research-toolkit": "Research Methods: A Practical Guide",
}

export function BooksPageContent({ books, isDemo, hasUnpublishedBooks, selectedLevel, academicLevelCounts }: BooksPageContentProps) {
  const { language, t } = useLanguage()
  const normalizedLevel = normalizeAcademicLevel(selectedLevel)
  const displayedLevel = normalizedLevel ? academicLevelLabel(normalizedLevel, language) : selectedLevel

  return (
    <main className="min-h-screen bg-[#f7f6f2] px-4 py-8 text-slate-900 dark:bg-slate-950 dark:text-slate-100 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <Link href="/courses" className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 transition hover:text-slate-950 dark:text-slate-300 dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" />{t("books.backToCourses")}
        </Link>
        <header className="mb-8 mt-7 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-indigo-700 dark:text-indigo-300">{t("books.shelfLabel")}</p>
            <h1 className="mt-2 font-serif text-4xl font-black tracking-tight sm:text-5xl">{t("books.title")}</h1>
            <p className="mt-3 max-w-2xl text-slate-600 dark:text-slate-300">{t("books.description")}</p>
          </div>
          {displayedLevel ? <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">{displayedLevel}</span> : null}
        </header>

        <section aria-labelledby="book-quick-select-heading" className="mb-7">
          <h2 id="book-quick-select-heading" className="mb-3 flex items-center gap-2 text-lg font-extrabold"><Sparkles aria-hidden="true" className="h-5 w-5 text-amber-500" />{t("catalog.quickSelect")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {topStudentClasses.map((level) => {
              const Icon = classIcons[level]
              const code = academicLevelForTopStudentClass(level)
              const count = academicLevelCounts[code]
              return <Link key={level} href={`/books?level=${encodeURIComponent(code)}`} className={`quick-select-card quick-select-card--${level.toLowerCase()} flex min-h-[76px] items-center gap-2.5 rounded-xl p-2.5 text-white transition sm:min-h-[84px] sm:gap-3 sm:p-3`}>
                <span className={`quick-select-icon quick-select-icon--${level.toLowerCase()}`}><Icon aria-hidden="true" className="h-5 w-5 sm:h-6 sm:w-6" /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-extrabold sm:text-base">{academicLevelLabel(code, language)}</span><span className="mt-0.5 block text-xs font-medium text-white/90">{new Intl.NumberFormat(language === "bn" ? "bn-BD" : "en-BD").format(count)} {language === "bn" ? "টি বই" : count === 1 ? "book" : "books"}</span></span>
                <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 opacity-90" />
              </Link>
            })}
          </div>
        </section>

        {isDemo ? (
          <div className="mb-5 rounded-xl border border-indigo-100 bg-indigo-50/70 px-4 py-3 text-sm text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950/50 dark:text-indigo-100">
            <strong>{t("books.sampleShelf")}</strong> {t("books.sampleShelfInfo")} {t("books.sampleShelfAdmin")}
          </div>
        ) : hasUnpublishedBooks && !books.length ? (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            {t("books.savedUnpublished")} {t("books.catalogWhenPublished")}
          </div>
        ) : null}

        {books.length ? (
          <div className="grid justify-items-center grid-cols-1 gap-x-3 gap-y-5 min-[360px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-6 lg:grid-cols-4 xl:grid-cols-5">
            {books.map((book) => (
              <BookProductCard
                key={book.id}
                id={book.id}
                title={isDemo && language === "en" ? demoTitles[book.id] ?? book.title : book.title}
                author={book.author}
                category={book.category}
                level={book.level}
                edition={book.edition}
                image={book.image}
                price={Math.round(book.price * (100 - book.discount) / 100)}
                language={language}
                isDemo={isDemo}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center dark:border-slate-700 dark:bg-slate-900">
            <BookOpen className="mx-auto h-10 w-10 text-indigo-700 dark:text-indigo-300" />
            <h2 className="mt-4 font-serif text-2xl font-bold">
              {normalizedLevel ? t("books.emptyLevel", { level: displayedLevel ?? "" }) : hasUnpublishedBooks ? t("books.emptyUnpublished") : t("books.preparing")}
            </h2>
          </div>
        )}
      </div>
    </main>
  )
}
