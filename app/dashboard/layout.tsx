import { redirect } from "next/navigation"

import { getCurrentUser } from "@/lib/auth"

export const dynamic = "force-dynamic"

export default async function StudentDashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  if (user.role !== "STUDENT") redirect("/admin")

  return children
}
