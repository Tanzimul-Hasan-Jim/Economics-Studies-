import { BooksPageContent } from "@/components/books-page-content"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { countAcademicLevels, normalizeAcademicLevel } from "@/lib/academic-level"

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
  const allBooks = (await getLandingPageSettings()).books
  const matchesLevel = (bookLevel: string) => !selectedLevel || Boolean(selectedAcademicLevel && normalizeAcademicLevel(bookLevel) === selectedAcademicLevel)
  const books = allBooks.filter((book) => book.published && matchesLevel(book.level))
  const isDemo = allBooks.length === 0
  const hasUnpublishedBooks = allBooks.some((book) => !book.published)
  const visibleBooks = isDemo
    ? demoBooks.filter((book) => matchesLevel(book.level))
    : books
  const academicLevelCounts = countAcademicLevels((isDemo ? demoBooks : allBooks.filter((book) => book.published)).map((book) => ({ level: book.level })))
  return <BooksPageContent books={visibleBooks.map(({ id, title, author, category, level, edition, image, price, discount }) => ({ id, title, author, category, level, edition, image, price, discount }))} isDemo={isDemo} hasUnpublishedBooks={hasUnpublishedBooks} selectedLevel={selectedLevel} academicLevelCounts={academicLevelCounts} />
}
