import { NextResponse } from "next/server"
import { z } from "zod"

import { getCurrentUser } from "@/lib/auth"
import { dispatchDueCourseNotifications, getAdminLearningNotifications, getStudentLearningNotifications, markStudentLearningNotificationsRead } from "@/lib/course-notifications"
import { smtpConfigured } from "@/lib/email"

export const dynamic = "force-dynamic"

const readSchema = z.object({
  action: z.enum(["read", "readAll"]),
  notificationId: z.string().min(1).optional(),
})

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to view course notifications." }, { status: 401 })

  let emailWarning = ""
  try {
    await dispatchDueCourseNotifications({ recipientId: user.id })
  } catch (error) {
    console.error("Notification email dispatch failed.", error)
    emailWarning = error instanceof Error ? error.message : "Automatic email delivery could not be completed."
  }

  if (user.role === "ADMIN") {
    const notifications = await getAdminLearningNotifications(user.id)
    return NextResponse.json({
      notifications,
      unreadCount: notifications.filter((notification) => !notification.isRead).length,
      emailWarning,
      emailConfigured: smtpConfigured(),
    })
  }

  const notifications = await getStudentLearningNotifications(user.id)
  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((notification) => !notification.isRead).length,
    emailWarning,
    emailConfigured: smtpConfigured(),
  })
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Sign in to update notifications." }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Choose a valid notification action." }, { status: 400 })
  }
  const parsed = readSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: "Choose a valid notification action." }, { status: 400 })

  const notifications = user.role === "ADMIN"
    ? await getAdminLearningNotifications(user.id)
    : await getStudentLearningNotifications(user.id)
  const ids = parsed.data.action === "readAll"
    ? notifications.map((notification) => notification.id)
    : parsed.data.notificationId && notifications.some((notification) => notification.id === parsed.data.notificationId)
      ? [parsed.data.notificationId]
      : []
  if (parsed.data.action === "read" && !ids.length) {
    return NextResponse.json({ error: "Notification not found." }, { status: 404 })
  }
  await markStudentLearningNotificationsRead(user.id, ids)
  return NextResponse.json({ success: true })
}
