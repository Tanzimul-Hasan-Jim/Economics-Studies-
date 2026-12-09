"use client"

import Image from "next/image"
import { BookOpen } from "lucide-react"
import { useEffect, useState } from "react"

import { googleDriveImageUrlFromShareLink } from "@/lib/google-drive"
import { useLanguage } from "@/components/language-provider"

type BookCoverProps = {
  title: string
  author: string
  category: string
  level: string
  edition: string
  image: string
  isDemo?: boolean
  size?: "card" | "detail" | "preview"
  displaySize?: { width: number; height: number }
  onIntrinsicSizeChange?: (width: number, height: number) => void
}

function coverPalette(level: string) {
  if (level === "HSC") return "from-slate-800 via-blue-950 to-slate-950"
  if (level === "Honours") return "from-slate-800 via-indigo-950 to-slate-950"
  if (level === "Masters") return "from-slate-800 via-teal-950 to-slate-950"
  return "from-slate-800 via-cyan-950 to-slate-950"
}

export function BookCover({ title, author, category, level, edition, image, isDemo = false, size = "card", displaySize, onIntrinsicSizeChange }: BookCoverProps) {
  const { t } = useLanguage()
  const [failed, setFailed] = useState(false)
  const imageUrl = googleDriveImageUrlFromShareLink(image) ?? image
  const showImage = Boolean(imageUrl && !failed)

  useEffect(() => {
    setFailed(false)
    onIntrinsicSizeChange?.(0, 0)
  }, [image, onIntrinsicSizeChange])

  const sizeClass = size === "detail"
    ? "aspect-[2/3] max-w-[300px]"
    : size === "preview"
      ? "aspect-[2/3] max-w-[140px]"
      : "h-[190px] max-w-none sm:h-[190px] lg:h-[200px]"
  const wrapperClass = displaySize
    ? "relative mx-auto max-w-full overflow-hidden"
    : `relative mx-auto w-full ${sizeClass} overflow-hidden rounded-xl border border-slate-200 bg-[#f3efe5] shadow-sm dark:border-slate-700 dark:bg-slate-800`

  return (
    <div className={wrapperClass} data-testid={displaySize ? "book-cover" : undefined} style={displaySize}>
      {showImage ? (
        <Image src={imageUrl} alt={`${title} cover`} fill sizes={size === "detail" ? "(max-width: 1024px) 80vw, 300px" : size === "preview" ? "140px" : "(max-width: 640px) 45vw, 220px"} unoptimized className={displaySize ? "rounded-sm object-contain object-center" : "object-contain object-center"} onLoad={(event) => onIntrinsicSizeChange?.(event.currentTarget.naturalWidth, event.currentTarget.naturalHeight)} onError={() => { setFailed(true); onIntrinsicSizeChange?.(0, 0) }} />
      ) : (
        <div aria-hidden="true" className={`relative mx-auto flex h-full aspect-[2/3] w-auto max-w-full flex-col justify-between overflow-hidden rounded-sm bg-gradient-to-br p-2.5 text-white sm:p-3 ${coverPalette(level)}`}>
          <div className="absolute -right-12 top-10 h-40 w-40 rounded-full border border-white/15" />
          <div className="absolute -right-5 top-16 h-28 w-28 rounded-full border border-white/15" />
          <div className="relative flex items-center gap-1.5 text-[8px] font-bold uppercase tracking-[0.12em] text-white/75">
            <BookOpen aria-hidden="true" className="h-4 w-4" /> Economics Studies
          </div>
          <div className="relative">
            <span className="line-clamp-1 text-[8px] font-bold uppercase tracking-[0.12em] text-cyan-200">{category}</span>
            <h3 className="mt-1 line-clamp-3 font-serif text-lg font-black leading-[1.1]">{title}</h3>
            <p className="mt-1 line-clamp-1 text-[9px] text-slate-200">{author}</p>
          </div>
          <span className="relative border-t border-white/20 pt-1 text-[8px] font-semibold uppercase tracking-[0.12em] text-white/70">
            {level}{edition ? ` · ${edition}` : ` · ${t("bookCover.studyGuide")}`}
          </span>
        </div>
      )}
      {isDemo ? <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-wider text-slate-800 shadow">{t("bookCover.sample")}</span> : null}
    </div>
  )
}
