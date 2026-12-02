import { prisma } from "@/lib/prisma"

export type SessionPolicy = { maxDevices: 2; suspensionHours: number }
const policyKey = "login_session_policy"
const defaultPolicy: SessionPolicy = { maxDevices: 2, suspensionHours: 24 }

export async function getSessionPolicy(): Promise<SessionPolicy> {
  const setting = await prisma.siteSetting.findUnique({ where: { key: policyKey } })
  if (!setting || typeof setting.value !== "object" || setting.value === null || Array.isArray(setting.value)) return defaultPolicy
  const value = setting.value as Record<string, unknown>
  const suspensionHours = typeof value.suspensionHours === "number" && Number.isInteger(value.suspensionHours) && value.suspensionHours >= 1 && value.suspensionHours <= 720
    ? value.suspensionHours
    : defaultPolicy.suspensionHours
  return { maxDevices: 2, suspensionHours }
}

export async function saveSessionPolicy(suspensionHours: number): Promise<SessionPolicy> {
  const policy: SessionPolicy = { maxDevices: 2, suspensionHours }
  await prisma.siteSetting.upsert({
    where: { key: policyKey },
    create: { key: policyKey, value: policy },
    update: { value: policy },
  })
  return policy
}
