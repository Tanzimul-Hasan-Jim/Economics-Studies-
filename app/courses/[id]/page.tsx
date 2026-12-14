import Link from "next/link"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import { ArrowLeft, BookOpen, CalendarCheck, CalendarDays, CheckCircle, Clock, MessageCircle, Play, PlayCircle, Star, Users } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card } from "@/components/ui/card"
import { CourseArtwork } from "@/components/course-artwork"
import { getCourseEnrollmentCount, getPublicCourses, isWhatsAppGroupInviteUrl } from "@/lib/course-store"
import { getCurrentUser } from "@/lib/auth"
import { getUserEnrollments } from "@/lib/learning"
import { EnrollButton } from "@/components/enroll-button"
import { CourseSeatCount } from "@/components/course-seat-count"
import { CourseReviews } from "@/components/course-reviews"
import { CourseRatingSummary } from "@/components/course-rating-summary"
import { CourseDemoThumbnail, DemoVideoFrame } from "@/components/demo-video-frame"
import { CourseScheduleCalendar } from "@/components/course-schedule-calendar"
import { courseWeekdays } from "@/lib/course-schedule"
import { getCourseLearningPlan, getCourseLessons } from "@/lib/learning"
import { getCourseAssignments } from "@/lib/assignment-store"
import { resolveLocalizedField, type Language } from "@/lib/i18n/types"
import { createServerTranslator } from "@/lib/i18n/server"
import { publicSiteUrl } from "@/lib/public-site-url"
import { absolutePublicUrl, breadcrumbJsonLd } from "@/lib/seo"
import { StructuredData } from "@/components/structured-data"
import { demoCourses } from "@/lib/demo-courses"
import { isKnownSyntheticCourse } from "@/lib/sitemap-policy"
import { getLandingPageSettings } from "@/lib/landing-page-store"
import { buildSocialPreview } from "@/lib/social-share"
import { publicRealInstructorProfiles } from "@/lib/public-community"

type Params = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params
  const course = (await getPublicCourses()).find((item) => item.id === id)
  if (!course) return { title: "Course not found", robots: { index: false, follow: false } }
  if (isKnownSyntheticCourse(course, demoCourses)) {
    return { title: course.title, robots: { index: false, follow: true } }
  }
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const title = resolveLocalizedField(course.localized?.title, language, course.title, "Economics course")
  const description = resolveLocalizedField(course.localized?.shortDescription, language, course.shortDescription || course.description, "")
  const url = `${publicSiteUrl()}/courses/${encodeURIComponent(course.id)}`
  const social = buildSocialPreview(await getLandingPageSettings(), language, { title: `${title} | BD Economics`, description, url, image: course.image, imageAlt: title })
  return {
    title: { absolute: social.title },
    description: social.description,
    alternates: { canonical: url },
    openGraph: social.openGraph,
    twitter: social.twitter,
  }
}

export default async function CourseDetailPage({ params }: Params) {
  const { id } = await params
  const courses = await getPublicCourses()
  const courseRecord = courses.find((item) => item.id === id)
  if (!courseRecord) notFound()
  const locale = (await cookies()).get("economics-language")?.value
  const language: Language = locale === "bn" ? "bn" : "en"
  const t = createServerTranslator(language)
  const course = {
    ...courseRecord,
    title: resolveLocalizedField(courseRecord.localized?.title, language, courseRecord.title, "Course"),
    category: resolveLocalizedField(courseRecord.localized?.category, language, courseRecord.category, "General"),
    description: resolveLocalizedField(courseRecord.localized?.description, language, courseRecord.description),
    shortDescription: resolveLocalizedField(courseRecord.localized?.shortDescription, language, courseRecord.shortDescription),
    batch: resolveLocalizedField(courseRecord.localized?.batchName, language, courseRecord.batch, "Upcoming batch"),
    content: courseRecord.content?.map((module) => ({
      ...module,
      title: resolveLocalizedField(module.localizedTitle, language, module.title, "Chapter"),
      lessons: module.lessons.map((lesson) => ({
        ...lesson,
        title: resolveLocalizedField(lesson.localizedTitle, language, lesson.title, "Lesson"),
      })),
    })),
  }
  const previewLessons = (course.content ?? [])
    .flatMap((module) => module.lessons.map((lesson) => ({ ...lesson, moduleTitle: module.title })))
    .filter((lesson) => lesson.isPreview && lesson.videoUrl)
    .slice(0, 2)
  const previewEmbedUrl = previewLessons[0] ? getYouTubeEmbedUrl(previewLessons[0].videoUrl ?? "") : null
  const previewVideoId = previewEmbedUrl ? new URL(previewEmbedUrl).pathname.split("/").at(-1) : undefined
  const [enrolledCount, currentUser, routineWeeks, routineLessons, routineAssignments, landingSettings] = await Promise.all([
    getCourseEnrollmentCount(course.id),
    getCurrentUser(),
    getCourseLearningPlan(course.id),
    getCourseLessons(course.id, true),
    getCourseAssignments(course.id),
    getLandingPageSettings(),
  ])
  const associatedInstructor = landingSettings.instructorsEnabled
    ? publicRealInstructorProfiles(landingSettings.instructors).find((profile) => profile.courseIds.includes(course.id)) ?? null
    : null
  const isEnrolledStudent = currentUser?.role === "STUDENT" &&
    (await getUserEnrollments(currentUser.id)).some((enrollment) => enrollment.courseId === course.id)
  const courseGroupLink = isEnrolledStudent && course.whatsappGroupUrl && isWhatsAppGroupInviteUrl(course.whatsappGroupUrl)
    ? course.whatsappGroupUrl
    : null
  const siteUrl = publicSiteUrl()
  const organizationId = `${siteUrl}/#organization`
  const courseSchema = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.shortDescription || course.description,
    url: `${siteUrl}/courses/${encodeURIComponent(course.id)}`,
    ...(course.image && absolutePublicUrl(course.image, siteUrl) ? { image: absolutePublicUrl(course.image, siteUrl) } : {}),
    ...(course.language ? { inLanguage: course.language } : {}),
    ...(course.studentLevel ? { educationalLevel: course.studentLevel } : {}),
    ...(course.category ? { about: { "@type": "Thing", name: course.category } } : {}),
    ...(course.instructor ? { instructor: { "@type": "Person", name: course.instructor } } : {}),
    provider: { "@id": organizationId },
  }
  // lesson.releaseAt is an access date, not the original video publication
  // date. Do not emit Google VideoObject markup without the real uploadDate.
  const breadcrumbs = breadcrumbJsonLd(siteUrl, [
    { name: language === "bn" ? "হোম" : "Home", path: "/" },
    { name: language === "bn" ? "কোর্স" : "Courses", path: "/courses" },
    { name: course.title, path: `/courses/${encodeURIComponent(course.id)}` },
  ])

  return (
    <>
    <StructuredData data={[courseSchema, breadcrumbs]} />
    <div className="mx-auto max-w-[1240px] px-4 pb-10 pt-5 sm:px-6 lg:px-8 lg:pt-7">
      <section className="relative isolate mb-7 bg-transparent text-white before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:bg-[#061a2f]">
        <div className="grid items-center gap-5 px-0 py-5 sm:gap-7 sm:py-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(360px,0.75fr)] lg:py-8">
          <div className="order-last lg:order-first">
            <Link href={`/courses?studentLevel=${encodeURIComponent(course.studentLevel)}`} className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-slate-300 transition hover:text-white"><ArrowLeft className="h-4 w-4" />{t("course.backToCourses")}</Link>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge className="border-0 bg-slate-700 text-amber-300">{course.studentLevel}</Badge>
              <Badge className="border-0 bg-slate-700 text-emerald-300">{course.type}</Badge>
              <CourseRatingSummary courseId={course.id} initialRating={course.rating} initialReviewCount={course.reviewCount ?? 0} initialLatestReviewComment={course.latestReviewComment ?? ""} />
            </div>
            <h1 className="text-2xl font-black leading-tight tracking-tight text-white sm:text-3xl">{course.title}</h1>
            <p className="mt-3 max-w-2xl whitespace-pre-line text-[13px] leading-5 text-slate-300 sm:text-sm sm:leading-6">{course.description}</p>
            {associatedInstructor ? <p className="mt-2 text-sm text-slate-300">{language === "bn" ? "শিক্ষক" : "Instructor"}: <Link className="font-semibold text-amber-200 underline decoration-amber-400/60 underline-offset-4 hover:text-amber-100" href={`/instructors/${encodeURIComponent(associatedInstructor.slug)}`}>{language === "bn" && associatedInstructor.nameBn ? associatedInstructor.nameBn : associatedInstructor.nameEn}</Link></p> : null}
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-300 sm:text-sm">
              <span className="inline-flex items-center gap-2"><Clock className="h-4 w-4" /> {course.duration}</span>
              <span className="inline-flex items-center gap-2"><Users className="h-4 w-4" /> {t("course.learnersEnrolled", { count: enrolledCount.toLocaleString(language === "bn" ? "bn-BD" : "en-BD") })}</span>
              <span>{course.level} &middot; {course.language}</span>
            </div>
            {isEnrolledStudent ? courseGroupLink ? (
              <a href={courseGroupLink} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#20bd5a]">
                <MessageCircle aria-hidden="true" className="h-5 w-5" /> {t("course.whatsappJoin")}</a>
            ) : (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">{t("course.whatsappMissing")}</p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-baseline gap-2.5">
              <span className="text-2xl font-black text-white">&#2547; {course.finalPrice.toLocaleString()}</span>
              {course.discount > 0 ? <span className="text-sm text-slate-400 line-through">&#2547; {course.price.toLocaleString()}</span> : null}
              {course.discount > 0 ? <span className="rounded-full bg-emerald-950/70 px-2 py-1 text-xs font-bold text-emerald-300">{t("course.discount", { percent: course.discount })}</span> : null}
            </div>
            <div className="mt-5 grid grid-cols-1 divide-y divide-white/15 rounded-xl border border-white/20 bg-white/[0.03] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-[1fr_1.4fr_1.2fr_0.8fr] lg:divide-x">
              <div className="flex items-start gap-2.5 p-3"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" /><div><p className="text-xs font-bold text-white">{t("catalog.batchStarts")}</p><p className="mt-1 text-sm font-semibold text-slate-100">{course.kickoffAt ? new Date(course.kickoffAt).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", weekday: "short", day: "numeric", month: "short" }) : course.batch}</p>{course.courseEndAt ? <p className="mt-1 text-[11px] text-slate-300">{t("course.courseEnds")} {new Date(`${course.courseEndAt}T12:00:00+06:00`).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", year: "numeric" })}</p> : null}</div></div>
              <div className="flex items-start gap-2.5 p-3 sm:border-l-0"><CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" /><div><p className="text-xs font-bold text-white">{t("course.liveClass")}</p><p className="mt-1 text-xs font-semibold leading-4 text-slate-100">{course.schedule}</p>{course.liveClassDays?.length ? <p className="mt-1 text-[11px] leading-4 text-slate-300">{t("course.weekly")} {course.liveClassDays.map((day) => courseWeekdays.find((weekday) => weekday.value === day)?.fullLabel).filter(Boolean).join(", ")}</p> : null}</div></div>
              <div className="flex items-start gap-2.5 p-3"><CalendarCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" /><div><p className="text-xs font-bold text-white">{t("course.supportClass")}</p><p className="mt-1 text-xs font-semibold leading-4 text-slate-100">{course.supportClassSchedule || t("course.schedulePending")}</p>{course.supportClassDays?.length ? <p className="mt-1 text-[11px] leading-4 text-slate-300">{t("course.weekly")} {course.supportClassDays.map((day) => courseWeekdays.find((weekday) => weekday.value === day)?.fullLabel).filter(Boolean).join(", ")}</p> : null}</div></div>
              <div className="flex items-start gap-2.5 p-3"><Users className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" /><div><p className="text-xs font-bold text-white">{t("course.seatsLeft")}</p><p className="mt-1 text-xs font-semibold leading-4 text-slate-100"><CourseSeatCount courseId={course.id} seatCapacity={course.seatCapacity ?? null} enrolledCount={enrolledCount} /></p></div></div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <div className="[&_button]:min-h-11 [&_button]:rounded-lg [&_button]:bg-amber-400 [&_button]:px-6 [&_button]:py-2.5 [&_button]:text-sm [&_button]:font-black [&_button]:text-slate-950 [&_button]:shadow-md [&_button]:shadow-amber-950/20 [&_button]:transition [&_button]:hover:bg-amber-300"><EnrollButton courseId={course.id} enrollmentOpen={course.enrollmentOpen !== false} /></div>
              <a href="#course-structure-heading" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/5 px-4 text-xs font-bold text-white transition hover:bg-white/10">{t("course.viewOutline")} <span aria-hidden="true">↓</span></a>
            </div>
          </div>

          <aside className="order-first min-w-0 rounded-2xl border border-slate-200 bg-white p-2.5 text-slate-900 shadow-lg dark:border-slate-700 dark:bg-[#192538] dark:text-slate-100 sm:p-3 lg:order-last">
            {previewLessons.length > 0 ? <h3 className="mb-2 px-1 text-sm font-bold text-slate-900 dark:text-white">{t("course.freeDemoClass")}</h3> : null}
            <div className="group relative aspect-video overflow-hidden rounded-xl bg-slate-950">
              <CourseDemoThumbnail videoId={previewVideoId} course={{ title: course.title, category: course.category, image: course.image, artworkVersion: course.artworkVersion }} />
              <div className="absolute inset-0 bg-slate-950/20" />
              {previewLessons.length > 0 ? <a href="#free-preview-heading" aria-label={t("course.freeDemoClass")} className="absolute inset-0 z-10 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-300"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#0B1929] shadow-xl ring-4 ring-white/60 transition group-hover:scale-105"><Play aria-hidden="true" className="ml-0.5 h-5 w-5 fill-current" /></span></a> : null}
            </div>
            <div className="flex items-center justify-between gap-2 px-1 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"><span>{course.category}</span><span className="text-slate-500 dark:text-slate-400">{course.type} · {course.language}</span></div>
            {previewLessons.length ? <p className="border-t border-slate-200 px-1 pt-2 text-[11px] font-semibold text-emerald-800 dark:border-slate-700 dark:text-emerald-300">{t("course.freeDemoAvailable")}</p> : null}
          </aside>
        </div>
      </section>

      <CourseScheduleCalendar
        courseId={course.id}
        lessons={routineLessons}
        availableLessons={routineLessons.filter((lesson) => !lesson.releaseAt || new Date(lesson.releaseAt).getTime() <= Date.now())}
        weeks={routineWeeks}
        assignments={routineAssignments}
        previewMode={false}
        kickoffAt={course.kickoffAt ?? ""}
        courseEndAt={course.courseEndAt ?? ""}
        courseDuration={course.duration}
        weeklySchedules={[
          { kind: "live", days: course.liveClassDays ?? [], details: course.schedule },
          { kind: "support", days: course.supportClassDays ?? [], details: course.supportClassSchedule ?? "" },
        ]}
        compactLayout
        audience={currentUser?.role === "ADMIN" ? "admin" : isEnrolledStudent ? "student" : "guest"}
        lessonHrefBase={currentUser?.role === "ADMIN" ? `/admin/preview/courses/${encodeURIComponent(course.id)}` : isEnrolledStudent ? `/learn/${encodeURIComponent(course.id)}` : `/courses/${encodeURIComponent(course.id)}/enroll`}
      />

      {previewLessons.length > 0 ? (
        <section aria-labelledby="free-preview-heading" className="mt-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-emerald-800">{t("course.freeLessonPreviews")}</p>
              <h2 id="free-preview-heading" className="mt-1 text-xl font-black tracking-tight text-slate-950 dark:text-slate-100 sm:text-2xl">{t("course.previewHeading")}</h2>
              <p className="mt-1 max-w-2xl text-[13px] leading-5 text-slate-600 dark:text-slate-300">{t("course.previewDescription")}</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900"><PlayCircle size={15} />{t("course.freeClassesCount", { count: previewLessons.length })}</span>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {previewLessons.map((lesson) => {
              const embedUrl = getYouTubeEmbedUrl(lesson.videoUrl ?? "")
              return embedUrl ? (
                <article key={`${lesson.moduleTitle}-${lesson.title}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-[#192538]">
                  <div className="aspect-video bg-slate-950">
                    <DemoVideoFrame src={embedUrl} title={`${lesson.title} — free course preview`} playLabel={`${t("course.freeDemoClass")}: ${lesson.title}`} course={{ title: course.title, category: course.category, image: course.image, artworkVersion: course.artworkVersion }} />
                  </div>
                  <div className="p-3.5 sm:p-4">
                    <p className="text-xs font-semibold text-emerald-800">{lesson.moduleTitle} · {t("course.freePreview")}</p>
                    <h3 className="mt-1 font-bold leading-6 text-slate-950">{lesson.title}</h3>
                  </div>
                </article>
              ) : null
            })}
          </div>
        </section>
      ) : null}

      <section className="mt-7 grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-[#192538]">
          <div className="p-4 sm:p-5">
            <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">{t("course.whatYouLearn")}</h2>
            <div className="mt-4 space-y-2">
              {course.learningOutcomes.map((item) => (
                <div key={item} className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-700 dark:bg-[#202f45]">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    <CheckCircle className="h-3.5 w-3.5" />
                  </span>
                  <p className="text-[13px] leading-5 text-slate-700 dark:text-slate-200">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card id="course-structure-heading" className="scroll-mt-24 border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-[#192538]">
          <div className="p-4 sm:p-5">
            <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">{t("course.courseStructure")}</h2>
            <div className="mt-4 space-y-3">
              {(course.content?.length ? course.content.map((week, index) => ({
                title: week.title,
                duration: week.duration ?? "",
                startAt: week.startAt || getWeekDate(course.kickoffAt, index),
                items: week.lessons.map((lesson) => lesson.title),
                quizInfo: week.quiz ? {
                  availableOn: week.quiz.availableOn,
                  questionCount: week.quiz.questions.length,
                  practice: week.quiz.practice ?? false,
                } : null,
              })) : course.curriculum.map((week, index) => ({
                title: week.title,
                duration: week.duration,
                startAt: getWeekDate(course.kickoffAt, index),
                items: week.items,
                quizInfo: null,
              }))).map((section, sectionIndex) => (
                <div key={`${section.title}-${sectionIndex}`} className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-[#202f45]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">{section.title}</span>
                    <span className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">{section.startAt ? `${t("course.starts")} ${new Date(section.startAt).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}` : section.duration}</span>
                  </div>
                  <ul className="mt-2 space-y-1.5 text-[13px] text-slate-600 dark:text-slate-300">
                    {section.items.map((item, index) => (
                      <li key={`${section.title}-${index}`} className="flex items-start gap-2">
                        <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-800 dark:text-cyan-300" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  {section.quizInfo ? <p className="mt-3 text-xs font-semibold text-emerald-800">{section.quizInfo.practice ? t("course.practiceQuizInfo", { count: section.quizInfo.questionCount }) : t("course.timedQuizInfo", { date: section.quizInfo.availableOn })}</p> : null}
                </div>
              ))}
            </div>
          </div>
        </Card>
      </section>

      <CourseReviews courseId={course.id} />

      <section className="mt-7 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-[#192538] sm:p-5">
        <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">{t("course.youMayLike")}</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {courses.filter((item) => item.id !== course.id && item.studentLevel === course.studentLevel).slice(0, 3).map((item) => (
            <Link key={item.id} href={`/courses/${item.id}`} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 transition hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#202f45] dark:hover:bg-slate-700">
              <CourseArtwork course={{ title: resolveLocalizedField(item.localized?.title, language, item.title, "Course"), category: resolveLocalizedField(item.localized?.category, language, item.category, "General"), image: item.image, artworkVersion: item.artworkVersion }} className="h-36 w-full" />
              <div className="p-3">
                <div className="mb-2 flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span>{resolveLocalizedField(item.localized?.category, language, item.category, "General")}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-700 dark:bg-amber-950 dark:text-amber-200"><Star className="h-3 w-3 fill-current" /> {item.rating}</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">{resolveLocalizedField(item.localized?.title, language, item.title, "Course")}</h3>
                <div className="mt-2 flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                  <span>&#2547; {item.finalPrice.toLocaleString()}</span>
                  <span>{item.level}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
    </>
  )
}

function getYouTubeEmbedUrl(value: string) {
  try {
    const url = new URL(value)
    if (url.protocol !== "https:") return null
    let videoId = ""
    if (url.hostname === "youtu.be") {
      videoId = url.pathname.slice(1)
    } else if (url.hostname === "youtube.com" || url.hostname === "www.youtube.com" || url.hostname === "m.youtube.com") {
      videoId = url.pathname === "/watch"
        ? url.searchParams.get("v") ?? ""
        : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] ?? ""
    }
    return /^[\w-]{11}$/.test(videoId) ? `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&enablejsapi=1` : null
  } catch {
    return null
  }
}

function getWeekDate(kickoffAt: string | undefined, index: number) {
  if (!kickoffAt) return ""
  const date = new Date(kickoffAt)
  if (Number.isNaN(date.getTime())) return ""
  date.setUTCDate(date.getUTCDate() + index * 7)
  return date.toISOString()
}
