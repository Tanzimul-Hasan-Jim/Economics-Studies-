import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, Eye, GraduationCap } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { getCurrentUser } from "@/lib/auth"
import { getCourses } from "@/lib/course-store"

export const dynamic = "force-dynamic"

export default async function CoursePreviewPickerPage() {
  const admin = await getCurrentUser()
  if (!admin) redirect("/login?role=ADMIN")
  if (admin.role !== "ADMIN") redirect("/dashboard")

  const courses = (await getCourses()).filter((course) => !course.ownerId || course.ownerId === admin.id)
  return <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-cyan-800">Admin preview</p>
        <h1 className="mt-1 text-3xl font-black text-slate-950">Preview by course</h1>
        <p className="mt-2 text-sm text-slate-600">Choose a course to see the shared student learning view. Preview progress starts at zero and is read-only.</p>
      </div>
      <Button asChild variant="outline"><Link href="/admin"><ArrowLeft className="mr-2 h-4 w-4" />Back to admin</Link></Button>
    </div>

    {courses.length ? <div className="grid gap-3 sm:grid-cols-2">
      {courses.map((course) => <Card key={course.id} className="flex items-center justify-between gap-3 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-800"><GraduationCap className="h-5 w-5" /></span>
          <div className="min-w-0">
            <p className="truncate font-bold text-slate-950">{course.title}</p>
            <p className="truncate text-xs text-slate-500">{course.category} · {course.studentLevel} · {course.published === false ? "Draft" : "Published"}</p>
          </div>
        </div>
        <Button asChild size="sm" className="shrink-0 bg-cyan-800 text-white hover:bg-cyan-700">
          <Link href={`/admin/preview/courses/${encodeURIComponent(course.id)}`}><Eye className="mr-2 h-4 w-4" />Preview</Link>
        </Button>
      </Card>)}
    </div> : <Card className="p-8 text-center text-sm text-slate-600">No courses are available to preview.</Card>}
  </main>
}
