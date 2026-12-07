import "server-only"

import fs from "node:fs/promises"
import path from "node:path"
import { Files, FilesError } from "files-sdk"
import { neon } from "files-sdk/neon"
import { remoteObjectStorageAllowed } from "@/lib/runtime-safety"

export const OBJECT_STORAGE_BUCKET = "assets"

export class ObjectStorageConfigError extends Error {}

let cachedFiles: Files | undefined

function shouldUseRemoteObjectStorage() {
  return remoteObjectStorageAllowed(process.env, hasObjectStorageConfig())
}

export function hasObjectStorageConfig() {
  return Boolean(
    process.env.AWS_ENDPOINT_URL_S3?.trim() &&
      process.env.AWS_ACCESS_KEY_ID?.trim() &&
      process.env.AWS_SECRET_ACCESS_KEY?.trim(),
  )
}

function isReadOnlyServerlessRuntime() {
  return Boolean(
    process.env.VERCEL ||
      process.env.AWS_LAMBDA_FUNCTION_NAME ||
      process.env.LAMBDA_TASK_ROOT ||
      process.env.NETLIFY,
  )
}

function getFilesClient() {
  if (!cachedFiles) {
    cachedFiles = new Files({
      adapter: neon({ bucket: OBJECT_STORAGE_BUCKET }),
    })
  }
  return cachedFiles
}

function localAssetPath(storageKey: string) {
  const parts = storageKey.split("/").filter(Boolean)
  return path.join(process.cwd(), "data", ...parts)
}

export async function putStoredObject(
  storageKey: string,
  bytes: Buffer,
  contentType: string,
) {
  if (shouldUseRemoteObjectStorage()) {
    await getFilesClient().upload(storageKey, bytes, { contentType })
    return
  }

  if (isReadOnlyServerlessRuntime()) {
    throw new ObjectStorageConfigError(
      "Object storage is not configured on this deployment. Add AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_REGION to your hosting environment variables.",
    )
  }

  const filePath = localAssetPath(storageKey)
  await fs.mkdir(path.dirname(filePath), { recursive: true })
  await fs.writeFile(filePath, bytes, { flag: "wx" })
}

export async function readStoredObject(storageKey: string): Promise<Buffer | null> {
  if (shouldUseRemoteObjectStorage()) {
    try {
      const file = await getFilesClient().download(storageKey)
      return Buffer.from(await file.arrayBuffer())
    } catch (error) {
      if (!(error instanceof FilesError && error.code === "NotFound")) {
        throw error
      }
    }
  }

  try {
    return await fs.readFile(localAssetPath(storageKey))
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return null
    }
    throw error
  }
}

export async function deleteStoredObject(storageKey: string) {
  if (shouldUseRemoteObjectStorage()) {
    try {
      await getFilesClient().delete(storageKey)
    } catch (error) {
      if (!(error instanceof FilesError && error.code === "NotFound")) {
        throw error
      }
    }
  }

  await fs.rm(localAssetPath(storageKey), { force: true }).catch(() => undefined)
}
