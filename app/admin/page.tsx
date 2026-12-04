import Link from "next/link"
import { redirect } from "next/navigation"
import { Eye, Home } from "lucide-react"

import { Button } from "@/components/ui/button"
import { AdminDashboard } from "@/components/admin-dashboard"
import { AdminLessonQuestionNotifier } from "@/components/admin-lesson-question-notifier"
import { AdminPaymentRequestNotifier } from "@/components/admin-payment-request-notifier"
import { getCurrentUser } from "@/lib/auth"

export default async function AdminPage() {
  const user = await getCurrentUser()
  if (!user) redirect("/login?role=ADMIN")
  if (user.role !== "ADMIN") redirect("/dashboard")

  return <>
    <AdminPaymentRequestNotifier />
    <AdminLessonQuestionNotifier />
    <div className="mx-auto mt-6 flex max-w-7xl flex-wrap items-center gap-3 px-4 sm:px-6 lg:px-8">
      <Button asChild variant="outline" className="border-slate-300 bg-white text-slate-800">
        <Link href="/courses" target="_blank" rel="noreferrer"><Home className="mr-2 h-4 w-4" />Open Courses page</Link>
      </Button>
      <Button asChild className="bg-cyan-800 text-white hover:bg-cyan-700">
        <Link href="/admin/preview/courses"><Eye className="mr-2 h-4 w-4" />Preview student course view</Link>
      </Button>
    </div>
    <AdminDashboard adminName={user.name} />
  </>
}
