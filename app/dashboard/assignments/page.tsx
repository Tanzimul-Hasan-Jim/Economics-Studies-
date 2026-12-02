import { redirect } from "next/navigation"

import { StudentAssignments } from "@/components/student-assignments"
import { getCurrentUser } from "@/lib/auth"

export default async function StudentAssignmentsPage() {
  const user = await getCurrentUser()
  if (!user) redirect("/login?next=%2Fdashboard%2Fassignments")
  if (user.role !== "STUDENT") redirect("/admin")
  return <StudentAssignments />
}
