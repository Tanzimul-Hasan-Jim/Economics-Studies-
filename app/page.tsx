import Link from "next/link"
import {
  ArrowDownRight,
  ArrowRight,
  Atom,
  BookOpen,
  ChartNoAxesCombined,
  Clock3,
  Globe2,
  Landmark,
  Play,
  Sparkles,
  Star,
  UsersRound,
  type LucideIcon,
} from "lucide-react"

import { getPublicCourses } from "@/lib/course-store"
import { sortStudentLevels } from "@/lib/course-audience"
import { getCourseEnrollmentCounts } from "@/lib/learning"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { CourseArtwork } from "@/components/course-artwork"

export const dynamic = "force-dynamic"

const categoryVisuals: Record<string, { icon: LucideIcon }> = {
  Microeconomics: { icon: Atom },
  Macroeconomics: { icon: ChartNoAxesCombined },
  "International Economics": { icon: Globe2 },
  "Development Economics": { icon: Landmark },
  "Research Methods": { icon: ChartNoAxesCombined },
}

export default async function Home() {
  const [courses, settings, enrollmentCounts] = await Promise.all([
    getPublicCourses(),
    getLandingPageSettings(),
    getCourseEnrollmentCounts(),
  ])
  const homepageCourses = courses.filter((course) => course.category !== "GYM/Fittness")
  const selectableCourses = settings.featuredCourseIds.length ? courses : homepageCourses
  const featuredCourses = settings.featuredCourseIds.length
    ? settings.featuredCourseIds
      .map((id) => selectableCourses.find((course) => course.id === id))
      .filter((course): course is (typeof homepageCourses)[number] => Boolean(course))
    : [...homepageCourses]
      .sort((a, b) =>
        (enrollmentCounts.get(b.id) ?? 0) - (enrollmentCounts.get(a.id) ?? 0) ||
        b.rating - a.rating ||
        (a.featuredOrder ?? 0) - (b.featuredOrder ?? 0),
      )
      .slice(0, 6)
  const featuredGroups = [...new Set(featuredCourses.map((course) => course.studentLevel))]
    .map((studentLevel) => ({
      studentLevel,
      courses: featuredCourses.filter((course) => course.studentLevel === studentLevel),
    }))
  const categories = [...new Set(homepageCourses.map((course) => course.category))]
  const studentLevels = sortStudentLevels(homepageCourses.map((course) => course.studentLevel))
  const lessonCount = homepageCourses.reduce(
    (total, course) => total + course.curriculum.reduce((courseTotal, module) => courseTotal + module.items.length, 0),
    0,
  )
  const renderCourseCard = (course: (typeof homepageCourses)[number]) => {
    const hasVideoDemo = course.content?.some((module) => module.lessons.some((lesson) => Boolean(lesson.videoUrl)))
    return (
      <article key={course.id} className="group overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/10">
        <div className="relative">
          <CourseArtwork course={{ title: course.title, category: course.category, image: course.image }} className="w-full" />
          {hasVideoDemo ? <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-slate-950/75 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm backdrop-blur"><Play aria-hidden="true" size={12} fill="currentColor" />YouTube demo</span> : null}
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-teal-900">{course.studentLevel}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1">{course.level}</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1">{course.type}</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-amber-800">
              <Star aria-hidden="true" className="h-3 w-3 fill-current" />
              {course.reviewCount ? `${course.rating.toFixed(1)} · ${course.reviewCount}` : "No ratings"}
            </span>
          </div>
          <h3 className="mt-4 text-lg font-extrabold leading-6 text-slate-950">{course.title}</h3>
          <p className="mt-2 min-h-[3rem] text-sm leading-6 text-slate-600">{course.shortDescription}</p>
          {course.latestReviewComment ? <div className="mt-4 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-600">সর্বশেষ শিক্ষার্থী রিভিউ</p>
              <Link href={`/courses/${course.id}#course-reviews-heading`} className="shrink-0 text-xs font-bold text-teal-800 hover:underline">সব রিভিউ</Link>
            </div>
            <blockquote className="mt-2 line-clamp-3 break-words text-sm leading-6 text-slate-700">“{course.latestReviewComment}”</blockquote>
          </div> : null}
          <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5"><Clock3 aria-hidden="true" size={14} />{course.duration}</span>
            <span>{course.language}</span>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">কোর্স ফি</span>
              <span className="mt-1 inline-flex items-baseline gap-2">
                <strong className="text-xl font-black text-slate-950">৳{course.finalPrice.toLocaleString("en-BD")}</strong>
                {course.discount > 0 ? <del className="text-xs text-slate-400">৳{course.price.toLocaleString("en-BD")}</del> : null}
              </span>
            </div>
            <Link
              href={`/courses/${course.id}`}
              aria-label={`${course.title} সম্পর্কে বিস্তারিত`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-slate-950 text-white transition group-hover:bg-teal-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <ArrowRight aria-hidden="true" size={18} />
            </Link>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="landing-home bg-[var(--site-page)]">
      <div className="mx-auto flex max-w-[1320px] flex-col px-4 pb-20 pt-6 sm:px-6 lg:px-8">
        {settings.sectionVisibility.hero ? <section style={{ order: settings.sectionOrder.indexOf("hero") }} className="site-hero-banner relative isolate overflow-hidden rounded-[2rem] bg-[var(--site-hero)] text-white shadow-xl shadow-slate-900/10 sm:rounded-[2.5rem]">
          <div
            aria-hidden="true"
            className="landing-hero-glow absolute inset-0 -z-10"
          />
          <div className="grid items-center gap-8 px-6 py-10 sm:px-10 sm:py-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-16 lg:py-[4.5rem]">
            <div className="relative z-10">
              <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-semibold tracking-wide text-cyan-100 sm:text-sm">
                <Sparkles aria-hidden="true" size={15} />
                {settings.hero.eyebrow}
              </p>
              <h1 className="mt-6 max-w-2xl text-3xl font-black leading-[1.16] tracking-tight sm:text-4xl xl:text-5xl">
                <span className="block">{settings.hero.headline}</span>
                <span className="block text-teal-300">{settings.hero.accent}</span>
                <span className="block">{settings.hero.headlineEnd}</span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-slate-300 sm:text-lg sm:leading-8">
                {settings.hero.description}
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/courses"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-teal-300 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-teal-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-200"
                >
                  {settings.hero.primaryLabel} <ArrowRight aria-hidden="true" size={17} />
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex min-h-12 items-center justify-center rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:border-white/40 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {settings.hero.secondaryLabel}
                </Link>
                <Link
                  href={settings.hero.youtubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-cyan-100 transition hover:bg-white/10 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <Play aria-hidden="true" size={15} fill="currentColor" />
                  {settings.hero.youtubeLabel}
                </Link>
              </div>
              <div className="mt-9 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/10 pt-6 text-sm text-slate-300">
                <span><strong className="mr-1.5 text-white">{homepageCourses.length}</strong>টি কোর্স</span>
                <span><strong className="mr-1.5 text-white">{categories.length}</strong>টি বিষয়</span>
                <span><strong className="mr-1.5 text-white">{lessonCount}</strong>টি lesson</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-[500px] rounded-[1.65rem] border border-white/10 bg-white/[0.06] p-6 shadow-2xl shadow-black/20 backdrop-blur sm:p-8 lg:ml-auto">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-300 text-slate-950"><BookOpen aria-hidden="true" size={24} /></span>
              <h2 className="mt-5 text-2xl font-extrabold text-white sm:text-3xl">{settings.hero.studentLevelSelector.title}</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">{settings.hero.studentLevelSelector.description}</p>
              <form action="/courses" method="get" className="mt-6 space-y-3">
                <label htmlFor="home-student-level" className="sr-only">{settings.hero.studentLevelSelector.fieldLabel}</label>
                <select id="home-student-level" name="studentLevel" required defaultValue="" className="h-12 w-full rounded-xl border border-white/20 bg-slate-950 px-4 text-sm font-semibold text-white outline-none focus:border-teal-300 focus:ring-2 focus:ring-teal-300/30">
                  <option value="" disabled>{settings.hero.studentLevelSelector.placeholder}</option>
                  {studentLevels.map((studentLevel) => <option key={studentLevel} value={studentLevel}>{studentLevel}</option>)}
                </select>
                <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-300 px-5 py-3 text-sm font-bold text-slate-950 transition hover:bg-teal-200">
                  {settings.hero.studentLevelSelector.buttonLabel} <ArrowRight aria-hidden="true" size={17} />
                </button>
              </form>
              <p className="mt-4 text-xs leading-5 text-slate-400">{settings.hero.studentLevelSelector.note}</p>
            </div>
          </div>
        </section> : null}

        {settings.sectionVisibility.highlights ? (
          <section aria-label="Learning highlights" style={{ order: settings.sectionOrder.indexOf("highlights") }} className="grid gap-3 py-8 sm:grid-cols-3 sm:gap-4 lg:py-10">
            {settings.highlights.map(({ title, description }, index) => {
              const Icon = [BookOpen, ChartNoAxesCombined, UsersRound][index]
              return (
                <div key={title} className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white px-5 py-4 shadow-sm shadow-slate-900/[0.02]">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Icon aria-hidden="true" size={20} /></span>
                  <span><strong className="block text-sm font-bold text-slate-900">{title}</strong><small className="mt-1 block text-xs text-slate-500">{description}</small></span>
                </div>
              )
            })}
          </section>
        ) : null}

        {settings.sectionVisibility.categories && categories.length > 0 ? (
          <section style={{ order: settings.sectionOrder.indexOf("categories") }} className="py-8 sm:py-10">
            <div className="mb-6 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.17em] text-teal-800">{settings.categories.eyebrow}</p>
                <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{settings.categories.title}</h2>
              </div>
              <Link href="/courses" className="hidden items-center gap-2 text-sm font-bold text-teal-900 transition hover:text-teal-700 sm:inline-flex">
                সব কোর্স <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {categories.map((category) => {
                const visual = categoryVisuals[category] ?? { icon: BookOpen }
                const Icon = visual.icon
                const count = homepageCourses.filter((course) => course.category === category).length
                return (
                  <Link
                    key={category}
                    href={`/courses?category=${encodeURIComponent(category)}`}
                    className="group rounded-2xl border border-slate-200/80 bg-white p-4 transition hover:-translate-y-0.5 hover:border-teal-200 hover:shadow-lg hover:shadow-teal-950/5 sm:p-5"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--site-primary-soft)] text-[var(--site-primary-dark)]"><Icon aria-hidden="true" size={21} /></span>
                    <strong className="mt-4 block text-sm font-bold leading-5 text-slate-900">{category}</strong>
                    <span className="mt-2 flex items-center justify-between text-xs text-slate-500">
                      {count} {count === 1 ? "course" : "courses"}
                      <ArrowDownRight aria-hidden="true" size={15} className="text-slate-400 transition group-hover:translate-x-0.5 group-hover:translate-y-0.5 group-hover:text-teal-800" />
                    </span>
                  </Link>
                )
              })}
            </div>
          </section>
        ) : null}

        {settings.sectionVisibility.courses ? (
        <section style={{ order: settings.sectionOrder.indexOf("courses") }} className="py-8 sm:py-10">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-teal-800">{settings.courses.eyebrow}</p>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{settings.courses.title}</h2>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{settings.courses.description}</p>
            </div>
            <Link href="/courses" className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-800 transition hover:border-teal-300 hover:text-teal-900">
              সব কোর্স দেখুন <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>

          {featuredCourses.length > 0 ? (
            settings.featuredCourseIds.length ? (
              <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                {featuredCourses.map(renderCourseCard)}
              </div>
            ) : (
              <div className="space-y-8">
                {featuredGroups.map(({ studentLevel, courses: groupCourses }) => (
                  <section key={studentLevel}>
                    <div className="mb-4 flex items-center justify-between gap-3">
                      <h3 className="text-lg font-extrabold text-slate-950">{studentLevel}</h3>
                      <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-900">{groupCourses.length}টি কোর্স</span>
                    </div>
                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
                      {groupCourses.map(renderCourseCard)}
                    </div>
                  </section>
                ))}
              </div>
            )
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
              <BookOpen aria-hidden="true" className="mx-auto text-slate-400" size={30} />
              <h3 className="mt-4 font-bold text-slate-900">নতুন কোর্স শিগগিরই আসছে</h3>
              <p className="mt-1 text-sm text-slate-600">কোর্স প্রকাশিত হলে এখানে দেখতে পাবেন।</p>
            </div>
          )}
        </section>
        ) : null}

        {settings.sectionVisibility.benefits ? (
        <section style={{ order: settings.sectionOrder.indexOf("benefits") }} className="grid gap-8 py-10 sm:py-14 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.17em] text-teal-800">{settings.benefits.eyebrow}</p>
            <h2 className="mt-3 text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl">
              {settings.benefits.title}
              <br />
              <span className="text-teal-800">{settings.benefits.accent}</span>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-7 text-slate-600">
              {settings.benefits.description}
            </p>
            <Link href="/courses" className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-teal-900 transition hover:text-teal-700">
              শেখার পথ বেছে নিন <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
          <div className="divide-y divide-slate-200 rounded-3xl border border-slate-200/80 bg-white px-5 shadow-sm sm:px-7">
            {settings.benefits.items.map(({ title, description }, index) => {
              const Icon = [Play, ChartNoAxesCombined, UsersRound][index]
              return (
                <div key={title} className="flex gap-4 py-5 sm:gap-5 sm:py-6">
                  <span className="pt-1 text-xs font-bold tracking-widest text-slate-400">0{index + 1}</span>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><Icon aria-hidden="true" size={20} /></span>
                  <div>
                    <h3 className="font-bold text-slate-950">{title}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{description}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
        ) : null}

        {settings.sectionVisibility.closing ? <section style={{ order: settings.sectionOrder.indexOf("closing") }} className="site-closing-banner relative isolate overflow-hidden rounded-[2rem] bg-teal-800 px-6 py-9 text-white sm:px-10 sm:py-12 lg:px-14">
          <div aria-hidden="true" className="landing-closing-glow absolute inset-0 -z-10" />
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-teal-100">{settings.closing.eyebrow}</p>
              <h2 className="mt-3 text-2xl font-black leading-tight sm:text-3xl">{settings.closing.title}</h2>
              <p className="mt-3 text-sm leading-6 text-teal-50/90">{settings.closing.description}</p>
            </div>
            <Link href="/courses" className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-teal-950 transition hover:bg-teal-50">
              {settings.closing.buttonLabel} <ArrowRight aria-hidden="true" size={17} />
            </Link>
          </div>
        </section> : null}
      </div>
    </div>
  )
}
