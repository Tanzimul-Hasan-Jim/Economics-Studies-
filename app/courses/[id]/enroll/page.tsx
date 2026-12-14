import Link from "next/link"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { cookies } from "next/headers"

import { PaymentRequestForm } from "@/components/payment-request-form"
import { PaymentGatewayCheckout } from "@/components/payment-gateway-checkout"
import { Card } from "@/components/ui/card"
import { getCurrentUser } from "@/lib/auth"
import { getCoursePaymentCode, paymentProviders, paymentProviderLabels } from "@/lib/course-payment"
import { getPublicCourses } from "@/lib/course-store"
import { getUserEnrollments } from "@/lib/learning"
import { getPaymentReviewMode, getPaymentSettings, getStudentPaymentRequest } from "@/lib/payment-store"
import { createServerTranslator } from "@/lib/i18n/server"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { robots: { index: false, follow: false, noarchive: true } }

export default async function EnrollCoursePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ payment?: string }> }) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  const language = (await cookies()).get("economics-language")?.value === "bn" ? "bn" : "en"
  const t = createServerTranslator(language)
  const course = (await getPublicCourses()).find((item) => item.id === id)
  if (!course) notFound()
  if (course.enrollmentOpen === false) return <div className="mx-auto max-w-2xl px-4 py-16"><Card className="space-y-4 p-6 text-center sm:p-10"><h1 className="text-2xl font-black text-slate-950">{t("enroll.closed")}</h1><p className="text-slate-600">{t("enroll.closedDescription")}</p><Link href={`/courses/${course.id}`} className="inline-flex items-center justify-center gap-2 font-semibold text-cyan-800 hover:underline"><ArrowLeft className="h-4 w-4" />{t("enroll.backToCourse")}</Link></Card></div>

  const user = await getCurrentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/courses/${id}/enroll`)}`)
  if (user.role !== "STUDENT") redirect("/admin")
  if ((await getUserEnrollments(user.id)).some((item) => item.courseId === course.id)) redirect(`/learn/${course.id}`)

  const [settings, existingRequest, reviewMode] = await Promise.all([
    getPaymentSettings(),
    getStudentPaymentRequest(user.id, course.id),
    getPaymentReviewMode(),
  ])
  const methods = paymentProviders.map((provider) => ({
    id: provider,
    label: paymentProviderLabels[provider],
    number: settings[provider].number,
    qrUrl: settings[provider].qrKey ? `/api/payment-qr/${provider}` : "",
  })).filter((method) => method.number)
  const paymentCode = getCoursePaymentCode(course.id)
  const visibleRequest = existingRequest && existingRequest.status !== "approved"
    ? { status: existingRequest.status, submittedAt: existingRequest.submittedAt }
    : null

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <Link href={`/courses/${course.id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950">
        <ArrowLeft className="h-4 w-4" />{t("enroll.backTo", { course: course.title })}
      </Link>
      <header className="mt-6">
        <p className="text-sm font-bold text-cyan-800">{t("enroll.title")}</p>
        <h1 className="mt-1 text-3xl font-black text-slate-950">{t("enroll.verification")}</h1>
        <p className="mt-2 text-slate-600">{course.title}</p>
      </header>

      <Card className="mt-6 space-y-5 p-5 sm:p-7">
        {query.payment === "received" ? <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">{t("enroll.paymentReceived")}</p> : null}
        {query.payment === "unverified" ? <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">{t("enroll.paymentUnverified")}</p> : null}
        {query.payment === "cancelled" ? <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">{t("enroll.paymentCancelled")}</p> : null}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-4">
          <div><p className="text-sm text-slate-500">{t("enroll.courseFee")}</p><p className="text-2xl font-black text-slate-950">৳ {course.finalPrice.toLocaleString(language === "bn" ? "bn-BD" : "en-BD")}</p></div>
          <div className="text-right"><p className="text-sm text-slate-500">{t("enroll.referenceCode")}</p><p className="font-mono text-lg font-bold text-cyan-900">{paymentCode}</p></div>
        </div>

        {reviewMode === "gateway" ? <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-cyan-950"><h2 className="font-bold">{t("enroll.secureCheckout")}</h2><p className="mt-1">{t("enroll.secureCheckoutDescription")}</p></div> : reviewMode === "both" ? <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-cyan-950"><h2 className="font-bold">{t("enroll.choosePayment")}</h2><p className="mt-1">{t("enroll.choosePaymentDescription")}</p></div> : <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"><h2 className="font-bold text-slate-950 dark:text-white">{t("enroll.chooseProvider")}</h2><p className="mt-1">{t("enroll.chooseProviderDescription")}</p><p className="mt-1 font-semibold">{t("enroll.neverShare")}</p></div>}

        {existingRequest?.status === "pending" ? <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-950">{t("enroll.requestPending")} {existingRequest.provider === "sslcommerz" ? existingRequest.gatewayVerifiedAt ? t("enroll.gatewayApproved") : t("enroll.gatewayWaiting") : t("enroll.adminReview")}</p> : course.finalPrice > 0 && (reviewMode === "gateway" || reviewMode === "both") ? <div className={reviewMode === "both" ? "space-y-6" : undefined}>
          <section aria-labelledby="online-payment-heading">
            {reviewMode === "both" ? <h2 id="online-payment-heading" className="mb-3 text-lg font-bold text-slate-950">{t("enroll.automaticPayment")}</h2> : null}
            <PaymentGatewayCheckout courseId={course.id} amount={course.finalPrice} />
          </section>
          {reviewMode === "both" ? <section aria-labelledby="manual-payment-heading" className="border-t border-slate-200 pt-6">
            <h2 id="manual-payment-heading" className="mb-3 text-lg font-bold text-slate-950">{t("enroll.manualPayment")}</h2>
            <PaymentRequestForm
              courseId={course.id}
              amount={course.finalPrice}
              courseCode={paymentCode}
              methods={methods}
              existingRequest={visibleRequest}
              smsAssisted={false}
            />
          </section> : null}
        </div> : course.finalPrice > 0 ? <PaymentRequestForm
          courseId={course.id}
          amount={course.finalPrice}
          courseCode={paymentCode}
          methods={methods}
          existingRequest={visibleRequest}
          smsAssisted={reviewMode === "sms_assisted"}
        /> : <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{t("enroll.feeMissing")}</p>}
      </Card>
    </div>
  )
}
