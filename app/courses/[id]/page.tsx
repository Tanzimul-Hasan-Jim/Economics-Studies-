import Link from "next/link"
import Image from "next/image"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import { ArrowLeft, BookOpen, CalendarCheck, CalendarDays, CheckCircle, Clock, MessageCircle, PlayCircle, Star, Users } from "lucide-react"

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
import { DemoVideoFrame } from "@/components/demo-video-frame"
import { CourseScheduleCalendar } from "@/components/course-schedule-calendar"
import { courseWeekdays } from "@/lib/course-schedule"
import { getCourseLearningPlan, getCourseLessons } from "@/lib/learning"
import { getCourseAssignments } from "@/lib/assignment-store"
import { resolveLocalizedField, type Language } from "@/lib/i18n/types"
import { createServerTranslator } from "@/lib/i18n/server"

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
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
  const previewVideoId = previewLessons[0] ? getYouTubeEmbedUrl(previewLessons[0].videoUrl ?? "")?.split("/").at(-1) : undefined
  const [enrolledCount, currentUser, routineWeeks, routineLessons, routineAssignments] = await Promise.all([
    getCourseEnrollmentCount(course.id),
    getCurrentUser(),
    getCourseLearningPlan(course.id),
    getCourseLessons(course.id, true),
    getCourseAssignments(course.id),
  ])
  const isEnrolledStudent = currentUser?.role === "STUDENT" &&
    (await getUserEnrollments(currentUser.id)).some((enrollment) => enrollment.courseId === course.id)
  const courseGroupLink = isEnrolledStudent && course.whatsappGroupUrl && isWhatsAppGroupInviteUrl(course.whatsappGroupUrl)
    ? course.whatsappGroupUrl
    : null

  return (
    <div className="mx-auto max-w-[1700px] px-4 pb-24 pt-6 sm:px-6 lg:px-8 lg:pt-8">
      {course.discount > 0 ? <div className="relative left-1/2 z-10 mb-0 flex w-screen -translate-x-1/2 items-center justify-center gap-2 bg-emerald-600 px-3 py-3 text-center text-sm font-black text-white sm:text-base">
        <span aria-hidden="true">✦</span> {t("course.specialOffer", { percent: course.discount })} <span aria-hidden="true">✦</span>
      </div> : null}

      <section className="relative isolate mb-10 bg-transparent text-white before:absolute before:inset-y-0 before:left-1/2 before:-z-10 before:w-screen before:-translate-x-1/2 before:bg-[#061a2f]">
        <div className="grid items-start gap-6 px-0 py-5 sm:gap-9 sm:py-8 lg:grid-cols-[1.25fr_0.75fr] lg:py-10">
          <div className="order-last lg:order-first">
            <Link href={`/courses?studentLevel=${encodeURIComponent(course.studentLevel)}`} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-300 transition hover:text-white"><ArrowLeft className="h-4 w-4" />{t("course.backToCourses")}</Link>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge className="border-0 bg-slate-700 text-amber-300">{course.studentLevel}</Badge>
              <Badge className="border-0 bg-slate-700 text-emerald-300">{course.type}</Badge>
              <CourseRatingSummary courseId={course.id} initialRating={course.rating} initialReviewCount={course.reviewCount ?? 0} initialLatestReviewComment={course.latestReviewComment ?? ""} />
            </div>
            <h1 className="text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.7rem]">{course.title}</h1>
            <p className="mt-4 max-w-2xl whitespace-pre-line text-sm leading-6 text-slate-300 sm:text-base sm:leading-7">{course.description}</p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3 text-sm text-slate-300">
              <span className="inline-flex items-center gap-2"><Clock className="h-4 w-4" /> {course.duration}</span>
              <span className="inline-flex items-center gap-2"><Users className="h-4 w-4" /> {t("course.learnersEnrolled", { count: enrolledCount.toLocaleString(language === "bn" ? "bn-BD" : "en-BD") })}</span>
              <span>{course.level} &middot; {course.language}</span>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <div className="[&_button]:min-h-12 [&_button]:rounded-lg [&_button]:bg-amber-400 [&_button]:px-7 [&_button]:py-3 [&_button]:text-base [&_button]:font-black [&_button]:text-slate-950 [&_button]:hover:bg-amber-300"><EnrollButton courseId={course.id} enrollmentOpen={course.enrollmentOpen !== false} /></div>
              <a href="#course-structure-heading" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-slate-100 px-5 text-sm font-bold text-slate-900 transition hover:bg-white">{t("course.viewOutline")} <span aria-hidden="true">↓</span></a>
            </div>
            {isEnrolledStudent ? courseGroupLink ? (
              <a href={courseGroupLink} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#20bd5a]">
                <MessageCircle aria-hidden="true" className="h-5 w-5" /> কোর্সের WhatsApp গ্রুপে যোগ দিন
              </a>
            ) : (
              <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900">এই course-এর WhatsApp group link admin এখনো যোগ করেননি।</p>
            ) : null}
            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-black text-white">&#2547; {course.finalPrice.toLocaleString()}</span>
              {course.discount > 0 ? <span className="text-base text-slate-400 line-through">&#2547; {course.price.toLocaleString()}</span> : null}
              {course.discount > 0 ? <span className="font-bold text-emerald-300">{t("course.discount", { percent: course.discount })}</span> : null}
            </div>
            <div className="mt-7 grid grid-cols-1 divide-y divide-white/30 rounded-xl border border-white/40 bg-white/[0.03] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-[1.1fr_1.4fr_1.2fr_0.8fr] lg:divide-x">
              <div className="flex items-start gap-3 p-3 sm:p-4"><CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /><div><p className="text-sm font-bold text-white">ব্যাচ শুরু</p><p className="mt-2 inline-block rounded-md bg-slate-600 px-2 py-1 font-bold text-white">{course.kickoffAt ? new Date(course.kickoffAt).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", weekday: "long", day: "numeric", month: "long" }) : course.batch}</p>{course.courseEndAt ? <p className="mt-2 text-sm text-slate-200">কোর্স শেষ: {new Date(`${course.courseEndAt}T12:00:00+06:00`).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", day: "numeric", month: "long", year: "numeric" })}</p> : null}</div></div>
              <div className="flex items-start gap-3 p-3 sm:p-4"><CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /><div><p className="text-sm font-bold text-white">লাইভ ক্লাস</p><p className="mt-2 font-bold leading-6 text-white">{course.schedule}</p>{course.liveClassDays?.length ? <p className="mt-1 text-sm leading-5 text-slate-200">প্রতি সপ্তাহে: {course.liveClassDays.map((day) => courseWeekdays.find((weekday) => weekday.value === day)?.fullLabel).filter(Boolean).join(", ")}</p> : null}</div></div>
              <div className="flex items-start gap-3 p-3 sm:p-4"><CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /><div><p className="text-sm font-bold text-white">সাপোর্ট ক্লাস</p><p className="mt-2 font-bold leading-6 text-white">{course.supportClassSchedule || "সময় পরে জানানো হবে"}</p>{course.supportClassDays?.length ? <p className="mt-1 text-sm leading-5 text-slate-200">প্রতি সপ্তাহে: {course.supportClassDays.map((day) => courseWeekdays.find((weekday) => weekday.value === day)?.fullLabel).filter(Boolean).join(", ")}</p> : null}</div></div>
              <div className="flex items-start gap-3 p-3 sm:p-4"><Users className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" /><div><p className="text-sm font-bold text-white">সিট বাকি</p><p className="mt-2 font-bold leading-6 text-white"><CourseSeatCount courseId={course.id} seatCapacity={course.seatCapacity ?? null} enrolledCount={enrolledCount} /></p></div></div>
            </div>
          </div>

          <aside className="order-first min-w-0 rounded-2xl border border-slate-200 bg-white p-3 text-slate-900 shadow-xl sm:rounded-[1.5rem] sm:p-4 lg:order-last">
            <div className="group relative aspect-video overflow-hidden rounded-xl bg-slate-950">
              {previewVideoId ? <Image src={`https://img.youtube.com/vi/${previewVideoId}/mqdefault.jpg`} alt="Free demo class preview" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-contain transition duration-300" /> : <CourseArtwork course={{ title: course.title, category: course.category, image: course.image }} className="h-full w-full" />}
              <div className="absolute inset-0 bg-slate-950/20" />
              {previewLessons.length > 0 ? <a href="#free-preview-heading" aria-label={`Watch ${previewLessons.length} free demo classes`} className="absolute inset-x-0 top-0 z-20 flex items-center gap-2 bg-slate-950/65 px-3 py-2.5 text-xs font-black text-white backdrop-blur-sm transition hover:bg-slate-950/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-300 sm:gap-3 sm:px-4 sm:py-3 sm:text-sm">
                <span className="flex h-8 w-10 shrink-0 items-center justify-center rounded-md bg-orange-400 text-white shadow sm:h-9 sm:w-11"><PlayCircle className="h-5 w-5 sm:h-6 sm:w-6" fill="currentColor" /></span>
                <span>{t("course.freeDemoClass")}</span>
              </a> : null}
              {previewLessons.length > 0 ? <a href="#free-preview-heading" aria-label="Play the free demo class" className="absolute inset-0 z-10 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-300"><span className="flex h-14 w-14 items-center justify-center rounded-full bg-orange-400 text-white shadow-xl ring-4 ring-white/60 transition group-hover:scale-110"><PlayCircle className="h-8 w-8" fill="currentColor" /></span></a> : null}
            </div>
            <div className="grid grid-cols-2 border-b border-slate-200 text-center text-sm font-bold text-slate-700">
              <div className="border-r border-slate-200 px-2 py-3">{course.category}</div>
              <div className="px-2 py-3 text-slate-500">{course.type} &middot; {course.language}</div>
            </div>
            <div className="px-1 pb-1 pt-3 sm:px-2 sm:pt-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.15em] text-slate-500">{t("catalog.courseFee")}</div>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                    <span className="text-3xl font-black text-slate-900">&#2547; {course.finalPrice.toLocaleString()}</span>
                    {course.discount > 0 ? <span className="text-sm text-slate-500 line-through">&#2547; {course.price.toLocaleString()}</span> : null}
                  </div>
                </div>
                {course.discount > 0 ? <span className="rounded-lg bg-emerald-100 px-2.5 py-1.5 text-xs font-black text-emerald-800">{t("course.discount", { percent: course.discount })}</span> : null}
              </div>
              {course.discount > 0 ? <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-800">{t("course.saveOffer", { percent: course.discount })}</div> : null}
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs sm:text-sm">
                <div><span className="block text-slate-500">{t("course.nextBatch")}</span><span className="mt-0.5 block font-bold text-slate-900">{course.batch}</span></div>
                <div><span className="block text-slate-500">{t("catalog.schedule")}</span><span className="mt-0.5 block font-bold text-slate-900">{course.schedule}</span></div>
                <div><span className="block text-slate-500">{t("catalog.duration")}</span><span className="mt-0.5 block font-bold text-slate-900">{course.duration}</span></div>
                {course.kickoffAt ? <div><span className="block text-slate-500">{t("course.starts")}</span><span className="mt-0.5 block font-bold text-slate-900">{new Date(course.kickoffAt).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}</span></div> : null}
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href="#course-structure-heading" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-slate-100 px-2 text-center text-xs font-bold text-slate-800 transition hover:bg-slate-200 sm:text-sm">{t("course.viewOutline")} &darr;</a>
                <div className="[&_button]:min-h-12 [&_button]:w-full [&_button]:justify-center [&_button]:rounded-xl [&_button]:bg-amber-400 [&_button]:px-2 [&_button]:py-3 [&_button]:text-xs [&_button]:font-black [&_button]:text-slate-950 [&_button]:hover:bg-amber-300 sm:[&_button]:text-sm"><EnrollButton courseId={course.id} enrollmentOpen={course.enrollmentOpen !== false} /></div>
              </div>
              <p className="mt-2 text-center text-[11px] text-slate-500">{t("course.freeDemoAvailable")} | {t("course.paymentApproval")}</p>
            </div>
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
        audience={currentUser?.role === "ADMIN" ? "admin" : isEnrolledStudent ? "student" : "guest"}
        lessonHrefBase={currentUser?.role === "ADMIN" ? `/admin/preview/courses/${encodeURIComponent(course.id)}` : isEnrolledStudent ? `/learn/${encodeURIComponent(course.id)}` : `/courses/${encodeURIComponent(course.id)}/enroll`}
      />

      {previewLessons.length > 0 ? (
        <section aria-labelledby="free-preview-heading" className="mt-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.17em] text-emerald-800">{t("course.freeLessonPreviews")}</p>
              <h2 id="free-preview-heading" className="mt-2 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">কোর্সে ভর্তি হওয়ার আগে ক্লাস দেখুন</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">এই sample class-গুলো সবার জন্য উন্মুক্ত—কোর্সে ভর্তি বা login ছাড়াই দেখতে পারবেন।</p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900"><PlayCircle size={15} />{previewLessons.length}টি free class</span>
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            {previewLessons.map((lesson) => {
              const embedUrl = getYouTubeEmbedUrl(lesson.videoUrl ?? "")
              return embedUrl ? (
                <article key={`${lesson.moduleTitle}-${lesson.title}`} className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                  <div className="aspect-video bg-slate-950">
                    <DemoVideoFrame src={embedUrl} title={`${lesson.title} — free course preview`} />
                  </div>
                  <div className="p-4 sm:p-5">
                    <p className="text-xs font-semibold text-emerald-800">{lesson.moduleTitle} · Free preview</p>
                    <h3 className="mt-1 font-bold leading-6 text-slate-950">{lesson.title}</h3>
                  </div>
                </article>
              ) : null
            })}
          </div>
        </section>
      ) : null}

      <section className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card className="border-slate-200 bg-white shadow-sm">
          <div className="p-6">
            <h2 className="text-2xl font-black text-slate-900">{t("course.whatYouLearn")}</h2>
            <div className="mt-5 space-y-3">
              {course.learningOutcomes.map((item) => (
                <div key={item} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
                  <span className="mt-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
                    <CheckCircle className="h-4 w-4" />
                  </span>
                  <p className="text-sm leading-6 text-slate-700">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card id="course-structure-heading" className="scroll-mt-24 border-slate-200 bg-white shadow-sm">
          <div className="p-6">
            <h2 className="text-2xl font-black text-slate-900">{t("course.courseStructure")}</h2>
            <div className="mt-5 space-y-4">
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
                <div key={`${section.title}-${sectionIndex}`} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-semibold text-slate-900">{section.title}</span>
                    <span className="text-xs font-medium uppercase tracking-[0.12em] text-slate-500">{section.startAt ? `${t("course.starts")} ${new Date(section.startAt).toLocaleDateString(language === "bn" ? "bn-BD" : "en-BD", { timeZone: "Asia/Dhaka", dateStyle: "medium" })}` : section.duration}</span>
                  </div>
                  <ul className="mt-3 space-y-2 text-sm text-slate-600">
                    {section.items.map((item, index) => (
                      <li key={`${section.title}-${index}`} className="flex items-start gap-2">
                        <BookOpen className="mt-0.5 h-4 w-4 text-cyan-800" />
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

      <section className="mt-10 rounded-[2rem] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-2xl font-black text-slate-900">{t("course.youMayLike")}</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {courses.filter((item) => item.id !== course.id && item.studentLevel === course.studentLevel).slice(0, 3).map((item) => (
            <Link key={item.id} href={`/courses/${item.id}`} className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 transition hover:border-slate-300 hover:bg-slate-100">
              <CourseArtwork course={{ title: resolveLocalizedField(item.localized?.title, language, item.title, "Course"), category: resolveLocalizedField(item.localized?.category, language, item.category, "General"), image: item.image }} className="h-36 w-full" />
              <div className="p-4">
                <div className="mb-2 flex items-center justify-between gap-3 text-xs text-slate-500">
                  <span>{resolveLocalizedField(item.localized?.category, language, item.category, "General")}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 font-medium text-amber-700"><Star className="h-3 w-3 fill-current" /> {item.rating}</span>
                </div>
                <h3 className="text-lg font-bold text-slate-900">{resolveLocalizedField(item.localized?.title, language, item.title, "Course")}</h3>
                <div className="mt-3 flex items-center justify-between text-sm text-slate-600">
                  <span>&#2547; {item.finalPrice.toLocaleString()}</span>
                  <span>{item.level}</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 shadow-[0_-8px_30px_rgba(15,23,42,0.12)] backdrop-blur">
        <div className="mx-auto flex max-w-[1700px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="hidden min-w-0 sm:block"><p className="truncate text-sm font-bold text-slate-900">{course.title}</p><p className="mt-0.5 text-xs text-slate-500">Enroll now · Course access after payment approval</p></div>
          <div className="ml-auto flex shrink-0 items-center gap-3 sm:ml-0 sm:gap-5">
            <div className="text-right"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 sm:text-xs">{t("catalog.courseFee")}</p><p className="text-lg font-black text-slate-950 sm:text-xl">&#2547; {course.finalPrice.toLocaleString()}</p></div>
            <div className="[&_button]:min-h-11 [&_button]:rounded-lg [&_button]:bg-amber-400 [&_button]:px-4 [&_button]:py-2 [&_button]:text-sm [&_button]:font-black [&_button]:text-slate-950 [&_button]:hover:bg-amber-300 sm:[&_button]:px-7"><EnrollButton courseId={course.id} enrollmentOpen={course.enrollmentOpen !== false} /></div>
          </div>
        </div>
      </div>
    </div>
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
