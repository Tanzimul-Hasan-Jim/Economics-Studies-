import crypto from "node:crypto"
import { prisma } from "@/lib/prisma"

export async function registerStoredAsset(input: { id?: string; storageKey: string; originalName: string; mimeType: string; sizeBytes: number; purpose: string }) {
  await prisma.storedAsset.upsert({ where: { storageKey: input.storageKey }, create: {
    id: input.id && /^[0-9a-f-]{36}$/i.test(input.id) ? input.id : crypto.randomUUID(),
    storageKey: input.storageKey, originalName: input.originalName.slice(0, 255), mimeType: input.mimeType.slice(0, 120),
    sizeBytes: input.sizeBytes, purpose: input.purpose.slice(0, 40),
  }, update: { originalName: input.originalName.slice(0, 255), mimeType: input.mimeType.slice(0, 120), sizeBytes: input.sizeBytes, purpose: input.purpose.slice(0, 40) } })
}

export async function removeStoredAsset(storageKey: string) {
  await prisma.storedAsset.deleteMany({ where: { storageKey } })
}
