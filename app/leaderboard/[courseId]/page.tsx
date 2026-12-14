import { notFound, redirect } from "next/navigation"

import { CourseLeaderboard } from "@/components/course-leaderboard"
import { getCurrentUser } from "@/lib/auth"

export const metadata = { robots: { index: false, follow: false, noarchive: true } }
import { getCourseLeaderboard } from "@/lib/leaderboard"
import { getUserEnrollments } from "@/lib/learning"

export const dynamic = "force-dynamic"

export default async function CourseLeaderboardPage({
  params,
}: {
  params: Promise<{ courseId: string }>
}) {
  const { courseId } = await params
  const user = await getCurrentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/leaderboard/${courseId}`)}`)
  if (user.role === "STUDENT" && !(await getUserEnrollments(user.id)).some((item) => item.courseId === courseId)) {
    redirect("/dashboard")
  }
  const leaderboard = await getCourseLeaderboard(courseId)
  if (!leaderboard) notFound()

  return (
    <CourseLeaderboard
      courseId={leaderboard.courseId}
      courseTitle={leaderboard.courseTitle}
      assessmentCount={leaderboard.assessmentCount}
      currentUserId={user.id}
      rows={leaderboard.rows}
    />
  )
}
