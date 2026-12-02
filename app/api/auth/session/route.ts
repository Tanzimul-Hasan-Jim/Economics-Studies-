import { NextResponse } from "next/server"

import { getCurrentUser } from "@/lib/auth"

export const dynamic = "force-dynamic"

const noStore = { headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" } }

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ authenticated: false }, { status: 200, ...noStore })
  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      profileImage: user.profileImage ?? null,
    },
  }, noStore)
}
