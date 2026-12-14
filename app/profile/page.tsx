import { redirect } from "next/navigation"

import { ProfileEditor } from "@/components/admin-profile-editor"
import { getCurrentUser } from "@/lib/auth"

export const metadata = { robots: { index: false, follow: false, noarchive: true } }

export const dynamic = "force-dynamic"

export default async function ProfilePage() {
  const user = await getCurrentUser()
  if (!user) redirect("/login")
  return <div className="mx-auto min-h-[50vh] max-w-4xl px-4 py-12 sm:px-6 lg:px-8"><ProfileEditor /></div>
}
