import { after, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { getCurrentUser } from "@/lib/auth"
import { landingPageSchema } from "@/lib/landing-page"
import { getLandingPageSettings, saveLandingPageSettings } from "@/lib/landing-page-store"
import { isAcademicLevel } from "@/lib/academic-level"
import { InvalidBookAcademicLevelError } from "@/lib/book-academic-level-policy"
import { submitIndexNowUrls } from "@/lib/indexnow"

export const dynamic = "force-dynamic"

async function authorize() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to manage books." }, { status: 401 })
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Administrator access required." }, { status: 403 })
  return null
}

export async function GET() {
  const denied = await authorize()
  if (denied) return denied
  const books = (await getLandingPageSettings()).books.map((book) => ({ ...book, needsAcademicLevelReview: !isAcademicLevel(book.level) }))
  return NextResponse.json({ books })
}

export async function PUT(request: Request) {
  const denied = await authorize()
  if (denied) return denied
  const body = await request.json().catch(() => null) as { books?: unknown } | null
  const current = await getLandingPageSettings()
  const parsed = landingPageSchema.safeParse({ ...current, books: body?.books })
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid book catalog.", issues: parsed.error.issues.map((issue) => ({ path: issue.path, message: issue.message })) }, { status: 400 })
  let saved
  try {
    saved = await saveLandingPageSettings(parsed.data)
  } catch (error) {
    if (error instanceof InvalidBookAcademicLevelError) return NextResponse.json({ error: error.message }, { status: 400 })
    throw error
  }
  const savedBooks = saved.books
  if (JSON.stringify(savedBooks) !== JSON.stringify(parsed.data.books)) {
    console.error("Book catalog read-back did not match the submitted catalog.")
    return NextResponse.json({ error: "The book catalog could not be confirmed after saving. Please reload and try again." }, { status: 500 })
  }
  revalidatePath("/")
  revalidatePath("/courses")
  revalidatePath("/books")
  revalidatePath("/books/[id]", "page")
  revalidatePath("/api/catalog-settings")
  const previousById = new Map(current.books.map((book) => [book.id, book]))
  const nextById = new Map(savedBooks.map((book) => [book.id, book]))
  const changedIds = new Set([...previousById.keys(), ...nextById.keys()])
  const changedBooks = [...changedIds].filter((id) => JSON.stringify(previousById.get(id)) !== JSON.stringify(nextById.get(id)))
  if (changedBooks.length > 0) {
    const urls = ["/books", ...changedBooks.flatMap((id) => {
      const oldBook = previousById.get(id)
      const newBook = nextById.get(id)
      return oldBook?.published || newBook?.published ? [`/books/${encodeURIComponent(id)}`] : []
    })]
    after(() => submitIndexNowUrls(urls))
  }
  return NextResponse.json({ books: savedBooks.map((book) => ({ ...book, needsAcademicLevelReview: !isAcademicLevel(book.level) })) })
}
