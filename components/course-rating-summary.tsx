"use client"

import { useEffect, useState } from "react"
import { Star } from "lucide-react"

type RatingSummary = { ratingAverage: number; reviewCount: number; latestReviewComment: string }

export function CourseRatingSummary({
  courseId,
  initialRating,
  initialReviewCount,
  initialLatestReviewComment,
}: {
  courseId: string
  initialRating: number
  initialReviewCount: number
  initialLatestReviewComment: string
}) {
  const [summary, setSummary] = useState<RatingSummary>({
    ratingAverage: initialRating,
    reviewCount: initialReviewCount,
    latestReviewComment: initialLatestReviewComment,
  })

  useEffect(() => {
    const onSummaryUpdate = (event: Event) => {
      const detail = (event as CustomEvent<RatingSummary & { courseId: string }>).detail
      if (detail.courseId === courseId) {
        setSummary({
          ratingAverage: detail.ratingAverage,
          reviewCount: detail.reviewCount,
          latestReviewComment: detail.latestReviewComment,
        })
      }
    }
    window.addEventListener("course-review-summary-updated", onSummaryUpdate)
    return () => {
      window.removeEventListener("course-review-summary-updated", onSummaryUpdate)
    }
  }, [courseId])

  return (
    <div aria-live="polite">
      <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-100">
        <Star aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-400" />
        {summary.reviewCount
          ? `${summary.ratingAverage.toFixed(1)} · ${summary.reviewCount} ${summary.reviewCount === 1 ? "review" : "reviews"}`
          : "No ratings yet"}
      </span>
      {summary.latestReviewComment ? <blockquote className="mt-2 max-w-2xl rounded-xl bg-white/10 px-3 py-2 text-sm leading-6 text-slate-100">“{summary.latestReviewComment}”</blockquote> : null}
    </div>
  )
}
