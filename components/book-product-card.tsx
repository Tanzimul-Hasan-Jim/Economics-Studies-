"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"

import { BookCover } from "@/components/book-cover"
import { BookListingInfo } from "@/components/book-listing-info"
import { getBookCoverDisplaySize } from "@/lib/book-cover-layout"

type BookProductCardProps = {
  id: string
  title: string
  author: string
  category: string
  level: string
  edition: string
  image: string
  price: number
  language: "en" | "bn"
  isDemo?: boolean
}

export function BookProductCard({ id, title, author, category, level, edition, image, price, language, isDemo = false }: BookProductCardProps) {
  const [intrinsicSize, setIntrinsicSize] = useState<{ width: number; height: number } | null>(null)
  const [isDesktop, setIsDesktop] = useState(false)

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)")
    const updateBreakpoint = () => setIsDesktop(desktopQuery.matches)
    updateBreakpoint()
    desktopQuery.addEventListener("change", updateBreakpoint)
    return () => desktopQuery.removeEventListener("change", updateBreakpoint)
  }, [])

  const handleIntrinsicSize = useCallback((width: number, height: number) => {
    setIntrinsicSize(width > 0 && height > 0 ? { width, height } : null)
  }, [])

  const targetHeight = isDesktop ? 200 : 190
  const displaySize = getBookCoverDisplaySize(intrinsicSize?.width ?? 2, intrinsicSize?.height ?? 3, targetHeight)

  const cardContents = (
    <>
      <BookCover
        title={title}
        author={author}
        category={category}
        level={level}
        edition={edition}
        image={image}
        displaySize={displaySize}
        onIntrinsicSizeChange={handleIntrinsicSize}
      />
      <BookListingInfo title={title} price={price} language={language} />
    </>
  )

  if (isDemo) {
    return <article className="mx-auto flex w-fit max-w-full self-start flex-col" style={{ width: displaySize.width }}>{cardContents}</article>
  }

  return (
    <Link
      data-testid="book-product-card"
      href={`/books/${encodeURIComponent(id)}`}
      className="group mx-auto inline-flex max-w-full self-start flex-col rounded-sm outline-none transition duration-200 hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-[#D4AF57] focus-visible:ring-offset-4 focus-visible:ring-offset-[#f7f6f2] dark:focus-visible:ring-offset-slate-950"
      style={{ width: displaySize.width }}
    >
      {cardContents}
    </Link>
  )
}
