import { getAssignments } from "@/lib/assignment-store"
import { readUsers } from "@/lib/auth"
import { getCourses, type ManagedCourse, type ManagedLesson } from "@/lib/course-store"
import { formatDhakaDateTime, getDeadlineTimestamp, getQuizDeadline } from "@/lib/grading"
import { getAllEnrollments } from "@/lib/learning"
import { getPaymentRequests } from "@/lib/payment-store"
import { getQuizAttempts } from "@/lib/quiz-store"
import { sendLearningEmail, smtpConfigured } from "@/lib/email"
import { prisma } from "@/lib/prisma"
import { omitKeys } from "@/lib/utils"
import { selectNotificationBatch } from "@/lib/notification-batch"
import type { LocalizedText } from "@/lib/i18n/types"

let operationQueue: Promise<void> = Promise.resolve()

export type NotificationKind = "video" | "live" | "quiz" | "assignment" | "deadline" | "submission" | "grade" | "result" | "payment" | "course" | "lesson_question" | "review" | "approval" | "security" | "notice"

export type LearningNotification = {
  id: string
  kind: NotificationKind
  courseId: string
  courseTitle: string
  title: string
  message: string
  availableAt: string
  href: string
  isRead: boolean
  localizedTitle?: LocalizedText
  localizedMessage?: LocalizedText
}

type NotificationEvent = Omit<LearningNotification, "isRead"> & {
  recipientId: string
  emailSubject: string
  emailBody: string
  emailAfterActivation?: boolean
}

function parseLocalizedUrgentNotice(value: string): { title: LocalizedText; message: LocalizedText } | null {
  try {
    const parsed: unknown = JSON.parse(value)
    if (!parsed || typeof parsed !== "object" || !("format" in parsed) || parsed.format !== "localized-urgent-notice-v1") return null
    const item = parsed as { title?: LocalizedText; message?: LocalizedText }
    return { title: item.title ?? {}, message: item.message ?? {} }
  } catch {
    return null
  }
}

type DeliveryRecord = {
  sent: string[]
  read: Record<string, string[]>
  activatedAt?: string
}

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = operationQueue.then(operation, operation)
  operationQueue = result.then(() => undefined, () => undefined)
  return result
}

async function readDeliveries(): Promise<DeliveryRecord> {
  const [sentRows, readRows, activation] = await Promise.all([
    prisma.emailDelivery.findMany({ where: { status: "sent" }, select: { eventKey: true } }),
    prisma.notificationDelivery.findMany({ where: { readAt: { not: null } }, select: { eventKey: true, recipientId: true } }),
    prisma.siteSetting.findUnique({ where: { key: "learning-notification-activation" } }),
  ])
  const read: Record<string, string[]> = {}
  for (const row of readRows) {
    const notificationId = row.eventKey.slice(0, -(row.recipientId.length + 1))
    ;(read[row.recipientId] ??= []).push(notificationId)
  }
  const activationValue = activation?.value as { activatedAt?: string } | undefined
  return { sent: sentRows.map((row) => row.eventKey), read, activatedAt: activationValue?.activatedAt }
}

async function recordEmailDelivery(eventKey: string) {
  await prisma.emailDelivery.update({ where: { eventKey }, data: { status: "sent", leaseUntil: null } })
}

async function claimEmailDelivery(eventKey: string) {
  const rows = await prisma.$queryRaw<Array<{ event_key: string }>>`
    INSERT INTO "email_deliveries" ("event_key", "sent_at", "status", "lease_until")
    VALUES (${eventKey}, NOW(), 'sending', NOW() + INTERVAL '5 minutes')
    ON CONFLICT ("event_key") DO UPDATE SET
      "status" = 'sending',
      "lease_until" = NOW() + INTERVAL '5 minutes'
    WHERE "email_deliveries"."status" <> 'sent'
      AND ("email_deliveries"."status" <> 'sending' OR "email_deliveries"."lease_until" <= NOW())
    RETURNING "event_key"
  `
  return rows.length === 1
}

async function releaseEmailDelivery(eventKey: string) {
  await prisma.emailDelivery.updateMany({ where: { eventKey, status: "sending" }, data: { status: "retry", leaseUntil: null } })
}

async function writeDeliveries(record: DeliveryRecord) {
  await prisma.$transaction(async (tx) => {
    for (const eventKey of record.sent) await tx.emailDelivery.upsert({ where: { eventKey }, create: { eventKey, status: "sent" }, update: { status: "sent", leaseUntil: null } })
    for (const [recipientId, ids] of Object.entries(record.read)) for (const id of ids) {
      const eventKey = `${id}:${recipientId}`
      await tx.notificationDelivery.upsert({ where: { eventKey }, create: {
        eventKey, recipientId, eventType: id.split(":", 1)[0].slice(0, 30), activatedAt: new Date(record.activatedAt ?? Date.now()), readAt: new Date(),
      }, update: { readAt: new Date() } })
    }
    if (record.activatedAt) await tx.siteSetting.upsert({ where: { key: "learning-notification-activation" }, create: { key: "learning-notification-activation", value: { activatedAt: record.activatedAt } }, update: { value: { activatedAt: record.activatedAt } } })
  })
}

function validDate(value?: string) {
  if (!value) return null
  const date = new Date(value)
  return Number.isFinite(date.getTime()) ? date : null
}

function dateOnlyAtDhakaStart(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return validDate(value)
  const date = new Date(`${value}T00:00:00+06:00`)
  return Number.isFinite(date.getTime()) ? date : null
}

function lessonReleaseAt(course: ManagedCourse, weekIndex: number, moduleStartAt?: string, lesson?: ManagedLesson, parentReleaseAt?: string) {
  const releaseAt = lesson?.releaseAt || parentReleaseAt || moduleStartAt
  if (releaseAt) return validDate(releaseAt)
  if (!course.kickoffAt) return null
  const kickoff = validDate(course.kickoffAt)
  if (!kickoff) return null
  kickoff.setUTCDate(kickoff.getUTCDate() + weekIndex * 7)
  return kickoff
}

function visibleAt(course: ManagedCourse, scheduledAt: Date) {
  if (!course.publishAt) return scheduledAt
  const publishedAt = validDate(course.publishAt)
  if (!publishedAt) return null
  return publishedAt > scheduledAt ? publishedAt : scheduledAt
}

function notificationEvent(input: Omit<NotificationEvent, "recipientId">, recipientId: string): NotificationEvent {
  return { ...input, recipientId }
}

async function buildNotificationEvents(now: Date): Promise<NotificationEvent[]> {
  const [users, courses, assignmentsData, attempts, paymentRequests, enrollments, answeredLessonQuestions, existingReviews, pendingLessonQuestions, pendingSuspensionAppeals, storedStudentNotifications] = await Promise.all([
    readUsers(),
    getCourses(),
    getAssignments(),
    getQuizAttempts(),
    getPaymentRequests(),
    getAllEnrollments(),
    prisma.lessonQuestion.findMany({
      where: { answeredAt: { not: null }, expiresAt: { gt: now } },
      select: { id: true, courseId: true, studentId: true, lessonTitle: true, answeredAt: true },
    }),
    prisma.courseReview.findMany({ select: { userId: true, courseId: true } }),
    prisma.lessonQuestion.findMany({
      where: { answeredAt: null, expiresAt: { gt: now } },
      select: { id: true, courseId: true, lessonTitle: true, createdAt: true },
    }),
    prisma.suspensionAppeal.findMany({
      where: { status: "PENDING" },
      select: { id: true, studentId: true, submittedAt: true },
    }),
    prisma.studentNotification.findMany({
      where: { availableAt: { lte: now } },
      include: { course: { select: { title: true } } },
    }),
  ])
  const students = new Set(users.filter((user) => user.role === "STUDENT").map((user) => user.id))
  const courseById = new Map(courses.map((course) => [course.id, course]))
  const enrolledByCourse = new Map<string, string[]>()
  const reviewedEnrollments = new Set(existingReviews.map((review) => `${review.userId}:${review.courseId}`))
  for (const enrollment of enrollments) {
    if (!students.has(enrollment.userId)) continue
    const enrolled = enrolledByCourse.get(enrollment.courseId) ?? []
    enrolled.push(enrollment.userId)
    enrolledByCourse.set(enrollment.courseId, enrolled)
  }
  const events: NotificationEvent[] = []
  const addForCourse = (event: Omit<NotificationEvent, "recipientId">, courseId: string) => {
    for (const recipientId of enrolledByCourse.get(courseId) ?? []) {
      events.push(notificationEvent(event, recipientId))
    }
  }

  for (const course of courses) {
    if (course.published === false) continue
    const courseHref = `/learn/${encodeURIComponent(course.id)}`
    for (const [weekIndex, week] of (course.content ?? []).entries()) {
      for (const [lessonIndex, lesson] of week.lessons.entries()) {
        const releaseAt = lessonReleaseAt(course, weekIndex, week.startAt, lesson)
        const availableAt = releaseAt && visibleAt(course, releaseAt)
        if (lesson.videoUrl && availableAt) {
          addForCourse({
            id: `video:${course.id}:${weekIndex}:${lessonIndex}`,
            kind: "video",
            courseId: course.id,
            courseTitle: course.title,
            title: lesson.title,
            message: `নতুন ভিডিও ক্লাস “${lesson.title}” এখন চালু হয়েছে।`,
            availableAt: availableAt.toISOString(),
            href: courseHref,
            emailSubject: `New lesson available: ${lesson.title}`,
            emailBody: `A new lesson, “${lesson.title}”, is now available in ${course.title}.`,
            emailAfterActivation: true,
          }, course.id)
        }

        for (const [submoduleIndex, submodule] of (lesson.submodules ?? []).entries()) {
          const submoduleReleaseAt = lessonReleaseAt(course, weekIndex, week.startAt, submodule, lesson.releaseAt)
          const submoduleAvailableAt = submoduleReleaseAt && visibleAt(course, submoduleReleaseAt)
          if (!submodule.videoUrl || !submoduleAvailableAt) continue
          addForCourse({
            id: `video:${course.id}:${weekIndex}:${lessonIndex}:${submoduleIndex}`,
            kind: "video",
            courseId: course.id,
            courseTitle: course.title,
            title: submodule.title,
            message: `নতুন ভিডিও ক্লাস “${submodule.title}” এখন চালু হয়েছে।`,
            availableAt: submoduleAvailableAt.toISOString(),
            href: courseHref,
            emailSubject: `New lesson available: ${submodule.title}`,
            emailBody: `A new lesson, “${submodule.title}”, is now available in ${course.title}.`,
            emailAfterActivation: true,
          }, course.id)
        }
      }

      for (const [liveIndex, liveClass] of (week.liveClasses ?? []).entries()) {
        const startAt = validDate(liveClass.startAt)
        const availableAt = startAt && visibleAt(course, startAt)
        if (!liveClass.url || !availableAt) continue
        addForCourse({
          id: `live:${course.id}:${weekIndex}:${liveIndex}`,
          kind: "live",
          courseId: course.id,
          courseTitle: course.title,
          title: liveClass.title,
          message: `“${liveClass.title}” লাইভ ক্লাসের লিংক এখন পাওয়া যাচ্ছে।`,
          availableAt: availableAt.toISOString(),
          href: courseHref,
          emailSubject: `Your live class link is ready: ${liveClass.title}`,
          emailBody: `The meeting link for “${liveClass.title}” in ${course.title} is now available.`,
          emailAfterActivation: true,
        }, course.id)
      }

      const quiz = week.quiz
      if (!quiz || quiz.practice) continue
      const quizAvailableAt = dateOnlyAtDhakaStart(quiz.availableOn)
      const availableAt = quizAvailableAt && visibleAt(course, quizAvailableAt)
      const quizHref = `/quizzes/${encodeURIComponent(course.id)}/${weekIndex}`
      if (availableAt) {
        addForCourse({
          id: `quiz:${course.id}:${weekIndex}:available`,
          kind: "quiz",
          courseId: course.id,
          courseTitle: course.title,
          title: quiz.title,
          message: `“${quiz.title}” কুইজটি এখন চালু হয়েছে।`,
          availableAt: availableAt.toISOString(),
          href: quizHref,
          emailSubject: `Quiz now available: ${quiz.title}`,
          emailBody: `The quiz “${quiz.title}” for ${course.title} is now open.`,
        }, course.id)
      }
      const deadlineAt = getDeadlineTimestamp(getQuizDeadline(quiz))
      if (deadlineAt && deadlineAt > now.getTime()) {
        const reminderAt = Math.max(availableAt?.getTime() ?? 0, deadlineAt - 24 * 60 * 60 * 1000)
        addForCourse({
          id: `quiz:${course.id}:${weekIndex}:deadline-reminder:${deadlineAt}`,
          kind: "deadline",
          courseId: course.id,
          courseTitle: course.title,
          title: `${quiz.title} · deadline reminder`,
          message: `“${quiz.title}” কুইজের deadline ${formatDhakaDateTime(new Date(deadlineAt).toISOString())}।`,
          availableAt: new Date(reminderAt).toISOString(),
          href: quizHref,
          emailSubject: `Reminder: ${quiz.title} deadline`,
          emailBody: `The deadline for “${quiz.title}” in ${course.title} is ${formatDhakaDateTime(new Date(deadlineAt).toISOString())} (Dhaka time).`,
          emailAfterActivation: true,
        }, course.id)
      }
    }
  }

  for (const assignment of assignmentsData.assignments) {
    const course = courseById.get(assignment.courseId)
    if (!course || course.published === false) continue
    const assignmentHref = "/dashboard/assignments"
    const createdAt = validDate(assignment.createdAt)
    if (createdAt) {
      addForCourse({
        id: `assignment:${assignment.id}:created`,
        kind: "assignment",
        courseId: course.id,
        courseTitle: course.title,
        title: assignment.title,
        message: `“${assignment.title}” assignment প্রকাশিত হয়েছে। জমা দেওয়ার শেষ সময়: ${formatDhakaDateTime(assignment.dueDate)}।`,
        availableAt: createdAt.toISOString(),
        href: assignmentHref,
        emailSubject: `New assignment: ${assignment.title}`,
        emailBody: `A new assignment, “${assignment.title}”, is available for ${course.title}. Deadline: ${formatDhakaDateTime(assignment.dueDate)}.`,
      }, assignment.courseId)
    }
    const dueAt = getDeadlineTimestamp(assignment.dueDate)
    if (dueAt && dueAt > now.getTime()) {
      const reminderAt = Math.max(Date.parse(assignment.createdAt) || 0, dueAt - 24 * 60 * 60 * 1000)
      if (reminderAt < dueAt) {
        addForCourse({
          id: `assignment:${assignment.id}:deadline-reminder:${dueAt}`,
          kind: "deadline",
          courseId: course.id,
          courseTitle: course.title,
          title: `${assignment.title} · deadline reminder`,
          message: `“${assignment.title}” assignment-এর শেষ সময় ${formatDhakaDateTime(assignment.dueDate)}।`,
          availableAt: new Date(reminderAt).toISOString(),
          href: assignmentHref,
          emailSubject: `Reminder: ${assignment.title} deadline`,
          emailBody: `The deadline for “${assignment.title}” in ${course.title} is ${formatDhakaDateTime(assignment.dueDate)} (Dhaka time).`,
          emailAfterActivation: true,
        }, assignment.courseId)
      }
    }
    const updatedAt = validDate(assignment.updatedAt)
    if (updatedAt && createdAt && updatedAt.getTime() > createdAt.getTime()) {
      addForCourse({
        id: `assignment:${assignment.id}:updated:${updatedAt.toISOString()}`,
        kind: "assignment",
        courseId: course.id,
        courseTitle: course.title,
        title: `${assignment.title} · updated`,
        message: `“${assignment.title}” assignment-এর তথ্য বা deadline আপডেট হয়েছে।`,
        availableAt: updatedAt.toISOString(),
        href: assignmentHref,
        emailSubject: `Assignment updated: ${assignment.title}`,
        emailBody: `The details or deadline for “${assignment.title}” in ${course.title} have been updated.`,
      }, assignment.courseId)
    }
  }

  for (const submission of assignmentsData.submissions) {
    const assignment = assignmentsData.assignments.find((item) => item.id === submission.assignmentId)
    const course = assignment && courseById.get(assignment.courseId)
    if (!assignment || !course || course.published === false || !students.has(submission.studentId)) continue
    const submittedAt = validDate(submission.submittedAt)
    if (submittedAt) {
      events.push(notificationEvent({
        id: `assignment-submission:${submission.id}`,
        kind: "submission",
        courseId: course.id,
        courseTitle: course.title,
        title: `${assignment.title} · submitted`,
        message: `আপনার “${assignment.title}” assignment জমা হয়েছে।`,
        availableAt: submittedAt.toISOString(),
        href: "/dashboard/assignments",
        emailSubject: `Assignment received: ${assignment.title}`,
        emailBody: `Your assignment “${assignment.title}” for ${course.title} was received successfully.`,
      }, submission.studentId))
    }
    const evaluatedAt = validDate(submission.evaluatedAt ?? undefined)
    if (evaluatedAt && submission.marks !== null) {
      const feedback = submission.feedback ? `Teacher feedback: ${submission.feedback}` : "Your teacher has evaluated this assignment."
      events.push(notificationEvent({
        id: `assignment-grade:${submission.id}:${evaluatedAt.toISOString()}`,
        kind: "grade",
        courseId: course.id,
        courseTitle: course.title,
        title: `${assignment.title} · marks published`,
        message: `আপনার নম্বর ${submission.marks} / ${assignment.maxMarks}। ${submission.feedback || "শিক্ষকের feedback দেখুন।"}`,
        availableAt: evaluatedAt.toISOString(),
        href: "/dashboard/assignments",
        emailSubject: `Your marks are ready: ${assignment.title}`,
        emailBody: `Your result for “${assignment.title}” in ${course.title} is ${submission.marks} / ${assignment.maxMarks}. ${feedback}`,
      }, submission.studentId))
    }
  }

  for (const attempt of attempts) {
    if (!attempt.submittedAt || !students.has(attempt.userId)) continue
    const course = courseById.get(attempt.courseId)
    if (!course) continue
    const submittedAt = validDate(attempt.submittedAt)
    const quiz = course.content?.[attempt.weekIndex]?.quiz ?? attempt.quizSnapshot
    if (!submittedAt || !quiz) continue
    events.push(notificationEvent({
      id: `quiz-result:${attempt.courseId}:${attempt.weekIndex}:${attempt.userId}:${submittedAt.toISOString()}`,
      kind: "result",
      courseId: course.id,
      courseTitle: course.title,
      title: `${quiz.title} · result ready`,
      message: `আপনার কুইজের ফলাফল ${attempt.score ?? 0} / ${attempt.totalQuestions}।`,
      availableAt: submittedAt.toISOString(),
      href: `/quizzes/${encodeURIComponent(course.id)}/${attempt.weekIndex}`,
      emailSubject: `Quiz result: ${quiz.title}`,
      emailBody: `Your result for “${quiz.title}” in ${course.title} is ${attempt.score ?? 0} / ${attempt.totalQuestions}.`,
    }, attempt.userId))
  }

  for (const question of answeredLessonQuestions) {
    const course = courseById.get(question.courseId)
    if (!course || course.published === false || !students.has(question.studentId) || !question.answeredAt) continue
    events.push(notificationEvent({
      id: `lesson-question-answer:${question.id}`,
      kind: "lesson_question",
      courseId: course.id,
      courseTitle: course.title,
      title: `স্যারের উত্তর · ${question.lessonTitle}`,
      message: `আপনার lesson-এর প্রশ্নের উত্তর এসেছে।`,
      availableAt: question.answeredAt.toISOString(),
      href: `/learn/${encodeURIComponent(course.id)}`,
      emailSubject: `Your lesson question was answered: ${course.title}`,
      emailBody: `Your instructor answered your question about “${question.lessonTitle}” in ${course.title}. Sign in to view the answer.`,
    }, question.studentId))
  }

  for (const enrollment of enrollments) {
    if (!students.has(enrollment.userId)) continue
    const course = courseById.get(enrollment.courseId)
    if (!course) continue
    const completedAt = validDate(enrollment.completedAt ?? undefined)
    if (completedAt) {
      events.push(notificationEvent({
        id: `course-complete:${enrollment.userId}:${course.id}:${completedAt.toISOString()}`,
        kind: "course",
        courseId: course.id,
        courseTitle: course.title,
        title: `${course.title} · course completed`,
        message: `অভিনন্দন! আপনি ${course.title} কোর্সটি সম্পন্ন করেছেন।`,
        availableAt: completedAt.toISOString(),
        href: `/certificates/${encodeURIComponent(course.id)}`,
        emailSubject: `Congratulations on completing ${course.title}`,
        emailBody: `Congratulations! You completed ${course.title}. Your completion certificate is ready.`,
      }, enrollment.userId))
    }

    const reviewOpenAt = validDate(course.reviewOpenAt)
    const reviewAvailableAt = completedAt && reviewOpenAt
      ? completedAt < reviewOpenAt ? completedAt : reviewOpenAt
      : completedAt ?? reviewOpenAt
    const reviewNotificationAt = reviewAvailableAt && visibleAt(course, reviewAvailableAt)
    if (reviewNotificationAt && course.published !== false && !reviewedEnrollments.has(`${enrollment.userId}:${course.id}`)) {
      events.push(notificationEvent({
        id: `course-review-open:${enrollment.userId}:${course.id}:${reviewNotificationAt.toISOString()}`,
        kind: "review",
        courseId: course.id,
        courseTitle: course.title,
        title: `${course.title} · review open`,
        message: `কোর্সের অভিজ্ঞতা শেয়ার করতে এখন review দিতে পারেন।`,
        availableAt: reviewNotificationAt.toISOString(),
        href: `/courses/${encodeURIComponent(course.id)}#course-reviews-heading`,
        emailSubject: `Course review is open: ${course.title}`,
        emailBody: `You can now share your experience and review ${course.title}.`,
      }, enrollment.userId))
    }
  }

  for (const payment of paymentRequests) {
    if (!payment.studentId || !students.has(payment.studentId)) continue
    const course = courseById.get(payment.courseId)
    const reviewedAt = validDate(payment.reviewedAt)
    const submittedAt = validDate(payment.submittedAt)
    if (!course) continue
    if (payment.status === "pending" && submittedAt) {
      events.push(notificationEvent({
        id: `payment:${payment.id}:pending`,
        kind: "payment",
        courseId: course.id,
        courseTitle: course.title,
        title: `Payment · ${course.title}`,
        message: `আপনার payment details জমা হয়েছে। Admin যাচাই করছেন।`,
        availableAt: submittedAt.toISOString(),
        href: `/courses/${encodeURIComponent(course.id)}/enroll`,
        emailSubject: `Payment received: ${course.title}`,
        emailBody: `Your payment details for ${course.title} were received and are awaiting administrator verification.`,
      }, payment.studentId))
    } else if (reviewedAt) {
      const approved = payment.status === "approved"
      events.push(notificationEvent({
        id: `payment:${payment.id}:${payment.status}`,
        kind: "payment",
        courseId: course.id,
        courseTitle: course.title,
        title: approved ? `Payment approved · ${course.title}` : `Payment update · ${course.title}`,
        message: approved
          ? `অভিনন্দন! আপনার payment approve হয়েছে এবং course access চালু।`
          : `আপনার payment request approve হয়নি। TrxID ও Reference যাচাই করে Admin-এর সঙ্গে যোগাযোগ করুন।`,
        availableAt: reviewedAt.toISOString(),
        href: approved ? `/learn/${encodeURIComponent(course.id)}` : `/courses/${encodeURIComponent(course.id)}/enroll`,
        emailSubject: approved ? `Payment approved: ${course.title}` : `Payment update: ${course.title}`,
        emailBody: approved
          ? `Your payment for ${course.title} has been manually verified. You can now access your course and its WhatsApp group.`
          : `Your payment request for ${course.title} was not approved. Please check your TrxID and Reference, then contact the administrator.`,
      }, payment.studentId))
    }
  }

  const administrators = users.filter((user) => user.role === "ADMIN" && user.accountStatus === "APPROVED")
  const addForAdmins = (event: Omit<NotificationEvent, "recipientId">) => {
    const ownerId = courseById.get(event.courseId)?.ownerId
    const recipients = ownerId ? administrators.filter((admin) => admin.id === ownerId) : administrators
    for (const admin of recipients) events.push(notificationEvent(event, admin.id))
  }
  for (const payment of paymentRequests) {
    if (payment.status !== "pending") continue
    const course = courseById.get(payment.courseId)
    const student = payment.studentId ? users.find((user) => user.id === payment.studentId) : undefined
    const submittedAt = validDate(payment.submittedAt)
    if (!submittedAt) continue
    addForAdmins({
      id: `admin-payment:${payment.id}`, kind: "payment", courseId: payment.courseId,
      courseTitle: course?.title ?? "Course", title: "Payment request needs review",
      message: `${student?.name ?? "A student"} submitted a payment request for ${course?.title ?? "a course"}.`,
      availableAt: submittedAt.toISOString(), href: "/admin?tab=payments",
      emailSubject: `Payment request needs review: ${course?.title ?? "Course"}`,
      emailBody: `${student?.name ?? "A student"} submitted a payment request for ${course?.title ?? "a course"}. Sign in to review it.`,
    })
  }
  for (const submission of assignmentsData.submissions) {
    if (submission.marks !== null) continue
    const assignment = assignmentsData.assignments.find((item) => item.id === submission.assignmentId)
    const course = assignment && courseById.get(assignment.courseId)
    if (!assignment || !course) continue
    const student = users.find((user) => user.id === submission.studentId)
    const submittedAt = validDate(submission.submittedAt)
    if (!submittedAt) continue
    addForAdmins({
      id: `admin-submission:${submission.id}`, kind: "submission", courseId: course.id,
      courseTitle: course.title, title: "Assignment submission needs grading",
      message: `${student?.name ?? "A student"} submitted ${assignment.title} for ${course.title}.`,
      availableAt: submittedAt.toISOString(), href: "/admin?tab=assignments",
      emailSubject: `Assignment submitted: ${assignment.title}`,
      emailBody: `${student?.name ?? "A student"} submitted ${assignment.title} for ${course.title}. Sign in to grade it.`,
    })
  }
  for (const question of pendingLessonQuestions) {
    const course = courseById.get(question.courseId)
    if (!course) continue
    addForAdmins({
      id: `admin-lesson-question:${question.id}`, kind: "lesson_question", courseId: question.courseId,
      courseTitle: course.title, title: "Student lesson question needs an answer",
      message: `A student asked a question about ${question.lessonTitle} in ${course.title}.`,
      availableAt: question.createdAt.toISOString(), href: "/admin?tab=questions",
      emailSubject: `Student question needs an answer: ${course.title}`,
      emailBody: `A student asked a question about ${question.lessonTitle} in ${course.title}. Sign in to respond.`,
    })
  }
  for (const student of users) {
    if (student.role !== "STUDENT" || student.accountStatus !== "PENDING") continue
    const createdAt = validDate(student.createdAt)
    if (!createdAt) continue
    addForAdmins({
      id: `admin-approval:${student.id}`, kind: "approval", courseId: "", courseTitle: "Student account",
      title: "Student account needs approval", message: `${student.name} requested a student account approval.`,
      availableAt: createdAt.toISOString(), href: "/admin?tab=students",
      emailSubject: `Student account approval: ${student.name}`,
      emailBody: `${student.name} requested access to the student workspace. Sign in to review the account.`,
    })
  }
  for (const appeal of pendingSuspensionAppeals) {
    const student = users.find((user) => user.id === appeal.studentId)
    if (!student) continue
    addForAdmins({
      id: `admin-security:${appeal.id}`, kind: "security", courseId: "", courseTitle: "Login security",
      title: "Student login security request needs review",
      message: `${student.name} requested approval after a device-limit suspension.`,
      availableAt: appeal.submittedAt.toISOString(), href: "/admin?tab=security",
      emailSubject: `Login security request: ${student.name}`,
      emailBody: `${student.name} requested administrator approval after a device-limit suspension. Sign in to review the request.`,
    })
  }

  for (const item of storedStudentNotifications) {
    if (!students.has(item.userId)) continue
    const localizedNotice = item.kind === "notice" ? parseLocalizedUrgentNotice(item.message) : null
    const emailBody = localizedNotice
      ? [
        localizedNotice.message.en && `English: ${localizedNotice.title.en || item.title}\n${localizedNotice.message.en}`,
        localizedNotice.message.bn && `বাংলা: ${localizedNotice.title.bn || item.title}\n${localizedNotice.message.bn}`,
      ].filter(Boolean).join("\n\n")
      : item.message
    events.push(notificationEvent({
      id: item.id,
      kind: (item.kind as NotificationKind) || "course",
      courseId: item.courseId ?? "",
      courseTitle: item.course?.title ?? "Course enrollment",
      title: localizedNotice?.title.en || localizedNotice?.title.bn || item.title,
      message: localizedNotice?.message.en || localizedNotice?.message.bn || item.message,
      ...(localizedNotice ? { localizedTitle: localizedNotice.title, localizedMessage: localizedNotice.message } : {}),
      availableAt: item.availableAt.toISOString(),
      href: item.href,
      emailSubject: localizedNotice
        ? [localizedNotice.title.en, localizedNotice.title.bn].filter(Boolean).join(" / ") || item.title
        : item.title,
      emailBody,
      emailAfterActivation: true,
    }, item.userId))
  }

  return events.filter((event) => Date.parse(event.availableAt) <= now.getTime())
}

async function ensureActivationTime(record: DeliveryRecord) {
  if (record.activatedAt) return
  record.activatedAt = new Date().toISOString()
  await writeDeliveries(record)
}

function deliveryKey(event: NotificationEvent) {
  return `${event.id}:${event.recipientId}`
}

export function getStudentLearningNotifications(userId: string) {
  return serialize(async () => {
    const now = new Date()
    const events = await buildNotificationEvents(now)
    const deliveries = await readDeliveries()
    await ensureActivationTime(deliveries)
    const readIds = new Set(deliveries.read[userId] ?? [])
    return events
      .filter((event) => event.recipientId === userId)
      .map((event) => ({
        ...omitKeys(event, ["recipientId", "emailSubject", "emailBody", "emailAfterActivation"]),
        isRead: readIds.has(event.id),
      }))
      .sort((a, b) => b.availableAt.localeCompare(a.availableAt))
  })
}

export async function markStudentLearningNotificationsRead(userId: string, notificationIds: string[]) {
  const hasAdminIds = notificationIds.some((id) => id.startsWith("admin-"))
  const validAdminIds = hasAdminIds
    ? new Set((await getAdminLearningNotifications(userId)).map((notification) => notification.id))
    : new Set<string>()
  return serialize(async () => {
    const record = await readDeliveries()
    await ensureActivationTime(record)
    const readIds = new Set(record.read[userId] ?? [])
    for (const id of notificationIds) if (!id.startsWith("admin-") || validAdminIds.has(id)) readIds.add(id)
    record.read[userId] = [...readIds]
    await writeDeliveries(record)
    await prisma.studentNotification.updateMany({ where: { userId, id: { in: notificationIds } }, data: { isRead: true } })
  })
}

export function getAdminLearningNotifications(adminId: string) {
  return serialize(async () => {
    const now = new Date()
    const [paymentRequests, assignmentsData, users, courses, deliveries, lessonQuestions, suspensionAppeals] = await Promise.all([
      getPaymentRequests(),
      getAssignments(),
      readUsers(),
      getCourses(),
      readDeliveries(),
      prisma.lessonQuestion.findMany({
        where: { answeredAt: null, expiresAt: { gt: now } },
        orderBy: { createdAt: "desc" },
        select: { id: true, courseId: true, studentId: true, lessonTitle: true, question: true, createdAt: true },
      }),
      prisma.suspensionAppeal.findMany({
        where: { status: "PENDING" },
        orderBy: { submittedAt: "desc" },
        select: { id: true, studentId: true, submittedAt: true },
      }),
    ])
    const userById = new Map(users.map((user) => [user.id, user]))
    const courseById = new Map(courses.map((course) => [course.id, course]))
    const readIds = new Set(deliveries.read[adminId] ?? [])
    const notifications: LearningNotification[] = []

    for (const request of paymentRequests) {
      if (!request.studentId) continue
      if (request.status !== "pending") continue
      const student = userById.get(request.studentId)
      const course = courseById.get(request.courseId)
      if (!course || course.ownerId !== adminId) continue
      notifications.push({
        id: `admin-payment:${request.id}`,
        kind: "payment",
        courseId: request.courseId,
        courseTitle: course?.title ?? "Deleted course",
        title: "Payment request needs review",
        message: `${student?.name ?? "A student"} submitted a ${request.provider} payment request for ৳${request.amount}.`,
        availableAt: request.submittedAt,
        href: "/admin?tab=payments",
        isRead: readIds.has(`admin-payment:${request.id}`),
      })
    }

    for (const submission of assignmentsData.submissions) {
      if (submission.marks !== null) continue
      const assignment = assignmentsData.assignments.find((item) => item.id === submission.assignmentId)
      if (!assignment) continue
      const student = userById.get(submission.studentId)
      const course = courseById.get(assignment.courseId)
      if (!course || course.ownerId !== adminId) continue
      notifications.push({
        id: `admin-submission:${submission.id}`,
        kind: "submission",
        courseId: assignment.courseId,
        courseTitle: course?.title ?? "Deleted course",
        title: "Assignment submission needs review",
        message: `${student?.name ?? "A student"} submitted ${assignment.title} for grading.`,
        availableAt: submission.submittedAt,
        href: "/admin?tab=assignments",
        isRead: readIds.has(`admin-submission:${submission.id}`),
      })
    }

    for (const question of lessonQuestions) {
      const student = userById.get(question.studentId)
      const course = courseById.get(question.courseId)
      if (!course || course.ownerId !== adminId) continue
      notifications.push({
        id: `admin-lesson-question:${question.id}`,
        kind: "lesson_question",
        courseId: question.courseId,
        courseTitle: course?.title ?? "Deleted course",
        title: "Student lesson question needs an answer",
        message: `${student?.name ?? "A student"} asked about ${question.lessonTitle}: ${question.question}`,
        availableAt: question.createdAt.toISOString(),
        href: "/admin?tab=questions",
        isRead: readIds.has(`admin-lesson-question:${question.id}`),
      })
    }

    for (const appeal of suspensionAppeals) {
      const student = userById.get(appeal.studentId)
      if (!student) continue
      notifications.push({
        id: `admin-security:${appeal.id}`,
        kind: "security",
        courseId: "",
        courseTitle: "Login security",
        title: "Student login security request needs review",
        message: `${student.name} requested approval after a device-limit suspension.`,
        availableAt: appeal.submittedAt.toISOString(),
        href: "/admin?tab=security",
        isRead: readIds.has(`admin-security:${appeal.id}`),
      })
    }

    for (const student of users) {
      if (student.role !== "STUDENT" || student.accountStatus !== "PENDING") continue
      notifications.push({
        id: `admin-approval:${student.id}`, kind: "approval", courseId: "", courseTitle: "Student account",
        title: "Student account needs approval", message: `${student.name} requested a student account approval.`,
        availableAt: student.createdAt, href: "/admin?tab=students",
        isRead: readIds.has(`admin-approval:${student.id}`),
      })
    }

    return notifications.sort((a, b) => b.availableAt.localeCompare(a.availableAt))
  })
}

export type DispatchOptions = string | { courseId?: string; recipientId?: string; recipientIds?: string[]; eventIds?: string[] }

export function dispatchDueLearningNotifications(options?: DispatchOptions) {
  const batchSize = 50
  const courseId = typeof options === "string" ? options : options?.courseId
  const recipientId = typeof options === "string" ? undefined : options?.recipientId
  const recipientIds = typeof options === "string" ? undefined : options?.recipientIds ? new Set(options.recipientIds) : undefined
  const eventIds = typeof options === "string" ? undefined : options?.eventIds ? new Set(options.eventIds) : undefined
  return serialize(async () => {
    const now = new Date()
    const events = await buildNotificationEvents(now)
    const record = await readDeliveries()
    await ensureActivationTime(record)
    if (!smtpConfigured()) return { sent: 0, configured: false }

    const sentSet = new Set(record.sent)
    const users = await readUsers()
    const userById = new Map(users.map((user) => [user.id, user]))
    const eligibleEvents = events.filter((event) => {
      if (courseId && event.courseId !== courseId) return false
      if (recipientId && event.recipientId !== recipientId) return false
      if (recipientIds && !recipientIds.has(event.recipientId)) return false
      if (eventIds && !eventIds.has(event.id)) return false
      return Boolean(userById.get(event.recipientId)) && !sentSet.has(deliveryKey(event))
    })
    const { batch, remaining } = selectNotificationBatch(eligibleEvents, batchSize)
    let sent = 0
    const failures: string[] = []
    for (const event of batch) {
      const recipient = userById.get(event.recipientId)
      const eventKey = deliveryKey(event)
      if (!recipient) continue
      try {
        if (!await claimEmailDelivery(eventKey)) continue
        const baseUrl = process.env.SITE_URL?.trim() || "http://localhost:3000"
        const actionUrl = new URL(event.href, baseUrl).toString()
        const delivered = await sendLearningEmail(recipient.email, event.emailSubject, event.emailBody, actionUrl)
        if (!delivered) {
          await releaseEmailDelivery(eventKey)
          failures.push(event.id)
          continue
        }
        sentSet.add(eventKey)
        await recordEmailDelivery(eventKey)
        sent += 1
      } catch (error) {
        await releaseEmailDelivery(eventKey).catch(() => undefined)
        console.error("Unable to deliver learning notification email.", {
          kind: event.kind,
          errorName: error instanceof Error ? error.name : "UnknownError",
        })
        failures.push(event.id)
      }
    }
    if (failures.length) throw new Error(`Some learning notification emails could not be sent (${failures.length}). Check the SMTP configuration and server logs.`)
    return { sent, configured: true, remaining }
  })
}
