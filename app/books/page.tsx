import { BooksPageContent } from "@/components/books-page-content"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { countAcademicLevels } from "@/lib/academic-level"
import { demoBooks } from "@/lib/demo-books"
import { allowDemoContentFallback } from "@/lib/runtime-safety"

export const dynamic = "force-dynamic"

export default async function BooksPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level: selectedLevel } = await searchParams
  const allBooks = (await getLandingPageSettings()).books
  const isDemo = allowDemoContentFallback() && allBooks.length === 0
  const hasUnpublishedBooks = allBooks.some((book) => !book.published)
  const academicLevelCounts = countAcademicLevels((isDemo ? demoBooks : allBooks.filter((book) => book.published)).map((book) => ({ level: book.level })))

  return <BooksPageContent books={[]} isDemo={isDemo} hasUnpublishedBooks={hasUnpublishedBooks} selectedLevel={selectedLevel?.trim()} academicLevelCounts={academicLevelCounts} />
}
