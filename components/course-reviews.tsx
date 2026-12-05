"use client"

import { FormEvent, useCallback, useEffect, useRef, useState } from "react"
import { LoaderCircle, Send, Star } from "lucide-react"

type Review = { id: string; rating: number; comment: string; createdAt: string; user: { name: string } }
type ReviewResponse = {
  reviews: Review[]
  canReview: boolean
  hasReviewed: boolean
  reviewOpensAt?: string | null
  ratingAverage: number
  reviewCount: number
}

export function CourseReviews({ courseId }: { courseId: string }) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [canReview, setCanReview] = useState(false)
  const [hasReviewed, setHasReviewed] = useState(false)
  const [reviewOpensAt, setReviewOpensAt] = useState<string | null>(null)
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const refreshSequence = useRef(0)

  const refresh = useCallback(async () => {
    const sequence = ++refreshSequence.current
    const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/reviews`, { cache: "no-store" })
    const result = await response.json() as ReviewResponse & { error?: string }
    if (sequence !== refreshSequence.current) return
    if (!response.ok) throw new Error(result.error || "Reviews could not be loaded.")
    setReviews(result.reviews)
    setCanReview(result.canReview)
    setHasReviewed(result.hasReviewed)
    setReviewOpensAt(result.reviewOpensAt ?? null)
    window.dispatchEvent(new CustomEvent("course-review-summary-updated", {
      detail: {
        courseId,
        ratingAverage: result.ratingAverage,
        reviewCount: result.reviewCount,
        latestReviewComment: result.reviews[0]?.comment ?? "",
      },
    }))
    setError("")
  }, [courseId])

  useEffect(() => {
    let active = true
    const update = () => {
      void refresh()
        .catch((cause: unknown) => { if (active) setError(cause instanceof Error ? cause.message : "Reviews could not be loaded.") })
        .finally(() => { if (active) setLoading(false) })
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") update()
    }
    const onProgressUpdate = (event: Event) => {
      const detail = (event as CustomEvent<{ courseId?: string }>).detail
      if (!detail?.courseId || detail.courseId === courseId) update()
    }
    const onFocus = () => update()
    update()
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") update()
    }, 15_000)
    document.addEventListener("visibilitychange", onVisibilityChange)
    window.addEventListener("course-progress-updated", onProgressUpdate)
    window.addEventListener("focus", onFocus)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      window.removeEventListener("course-progress-updated", onProgressUpdate)
      window.removeEventListener("focus", onFocus)
    }
  }, [courseId, refresh])

  useEffect(() => {
    if (!reviewOpensAt) return
    const delay = new Date(reviewOpensAt).getTime() - Date.now()
    if (!Number.isFinite(delay) || delay <= 0) {
      void refresh().catch(() => undefined)
      return
    }
    const timer = window.setTimeout(() => {
      void refresh().catch(() => undefined)
    }, Math.min(delay + 250, 2_147_483_647))
    return () => window.clearTimeout(timer)
  }, [refresh, reviewOpensAt])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError("")
    setNotice("")
    try {
      const response = await fetch(`/api/courses/${encodeURIComponent(courseId)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment }),
      })
      const result = await response.json() as { review?: Review; error?: string }
      if (!response.ok) throw new Error(result.error || "Your review could not be posted.")
      setComment("")
      const postedReview = result.review
      refreshSequence.current += 1
      if (postedReview) {
        setReviews((current) => [postedReview, ...current.filter((item) => item.id !== postedReview.id)])
        setCanReview(false)
        setHasReviewed(true)
      }
      setNotice("Thank you. Your review is now visible to course visitors.")
      try {
        await refresh()
      } catch {
        setNotice("Your review was posted successfully. The review list will refresh automatically.")
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your review could not be posted.")
    } finally {
      setSaving(false)
    }
  }

  const average = reviews.length ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length : 0

  return (
    <section aria-labelledby="course-reviews-heading" className="course-reviews-panel mt-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-[#192538] sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-[11px] font-bold uppercase tracking-[0.15em] text-cyan-800 dark:text-cyan-300">Student feedback</p><h2 id="course-reviews-heading" className="mt-1 text-xl font-black text-slate-950 dark:text-slate-100">Course reviews</h2></div>
        {reviews.length ? <div className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{average.toFixed(1)} · {reviews.length} {reviews.length === 1 ? "review" : "reviews"}</div> : null}
      </div>

      {courseId === "demo-hsc-first-paper" ? <article className="mt-5 rounded-2xl border border-dashed border-cyan-300 bg-cyan-50/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2"><span className="rounded-full bg-cyan-100 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-cyan-900">Demo review · Example only</span><span className="text-xs font-medium text-cyan-900">Not a real student review</span></div>
        <p className="mt-3 font-bold text-slate-900">Sample learner</p>
        <div className="mt-2 flex gap-0.5" aria-label="5 out of 5 sample stars">{Array.from({ length: 5 }, (_, index) => <Star key={index} className="h-4 w-4 fill-amber-400 text-amber-400" />)}</div>
        <p className="mt-3 text-sm leading-6 text-slate-700">ধারণাগুলো ধাপে ধাপে সাজানো থাকায় বিষয়টি বুঝতে সুবিধা হয়েছে। গ্রাফ ও উদাহরণগুলো পড়া মনে রাখতে সাহায্য করেছে।</p>
      </article> : null}

      {loading ? <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Loading course reviews...</p> : reviews.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">
        {reviews.map((review) => <article key={review.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-700 dark:bg-[#202f45]">
          <div className="flex items-center justify-between gap-3"><p className="font-bold text-slate-900 dark:text-slate-100">{review.user.name}</p><time className="text-xs text-slate-500 dark:text-slate-400" dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}</time></div>
          <div className="mt-2 flex gap-0.5" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: 5 }, (_, index) => <Star key={index} className={`h-4 w-4 ${index < review.rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} />)}</div>
          <p className="mt-2 whitespace-pre-wrap text-[13px] leading-5 text-slate-700 dark:text-slate-200">{review.comment}</p>
        </article>)}
      </div> : <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600 dark:bg-[#202f45] dark:text-slate-300">No student reviews yet.</p>}

      {!loading && canReview && !hasReviewed ? <form onSubmit={submit} className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-700">
        <h3 className="font-bold text-slate-950 dark:text-slate-100">Share your course experience</h3>
        <div className="mt-3 flex items-center gap-1" role="radiogroup" aria-label="Your rating">
          {Array.from({ length: 5 }, (_, index) => {
            const value = index + 1
            return <button key={value} type="button" role="radio" aria-checked={rating === value} aria-label={`${value} star${value === 1 ? "" : "s"}`} onClick={() => setRating(value)} className="rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"><Star className={`h-7 w-7 ${value <= rating ? "fill-amber-400 text-amber-400" : "text-slate-300"}`} /></button>
          })}
        </div>
        <label className="mt-3 block text-sm font-semibold text-slate-700">Your comment<textarea required minLength={10} maxLength={1200} rows={4} value={comment} onChange={(event) => setComment(event.target.value)} placeholder="What did you learn, and who would you recommend this course to?" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100" /><span aria-live="polite" className="mt-1 block text-xs font-normal text-slate-500">{comment.trim().length < 10 ? `কমপক্ষে ১০ অক্ষর লিখুন · ${comment.trim().length}/1200` : `${comment.trim().length}/1200`}</span></label>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">You can post one review per course. Your name and comment will be public.</p><button type="submit" disabled={saving || comment.trim().length < 10} className="inline-flex items-center justify-center rounded-xl bg-cyan-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-cyan-900 disabled:cursor-not-allowed disabled:opacity-50">{saving ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}Post review</button></div>
      </form> : null}
      {!loading && hasReviewed ? <p className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm font-medium text-emerald-800">You have already reviewed this course. Thank you for sharing your experience.</p> : null}
      {!loading && !canReview && !hasReviewed ? <p className="mt-5 text-xs text-slate-500">{reviewOpensAt
        ? `Reviews open ${new Date(reviewOpensAt).toLocaleString("en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium", timeStyle: "short" })} (Dhaka time).`
        : "Enrolled students can review this course after finishing it or when the administrator opens reviews."}</p> : null}
      {error ? <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p> : null}
    </section>
  )
}
