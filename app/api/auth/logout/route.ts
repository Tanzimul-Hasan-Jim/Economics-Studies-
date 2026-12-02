import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { logoutSession } from "@/lib/auth"

export async function POST() {
  const cookieStore = await cookies()
  const token = cookieStore.get("economics_session")?.value

  // Clear the browser cookie even if session cleanup is temporarily unavailable.
  cookieStore.delete("economics_session")
  if (token) {
    void logoutSession(token).catch((error) => {
      console.error("Failed to remove logged-out session", error)
    })
  }

  return NextResponse.json({ success: true }, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  })
}
