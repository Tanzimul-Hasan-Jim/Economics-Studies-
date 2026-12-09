import "server-only"

import fs from "node:fs/promises"
import path from "node:path"
import { Files, FilesError } from "files-sdk"
import { neon } from "files-sdk/neon"
import { CopyObjectCommand, GetObjectCommand, HeadObjectCommand, ListObjectsV2Command, S3Client } from "@aws-sdk/client-s3"
import { remoteObjectStorageAllowed } from "@/lib/runtime-safety"

export const OBJECT_STORAGE_BUCKET = "assets"

export class ObjectStorageConfigError extends Error {}

let cachedFiles: Files | undefined
let cachedS3: S3Client | undefined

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

function getS3Client() {
  if (!process.env.AWS_ENDPOINT_URL_S3?.trim() || !process.env.AWS_ACCESS_KEY_ID?.trim() || !process.env.AWS_SECRET_ACCESS_KEY?.trim() || !process.env.AWS_REGION?.trim()) {
    throw new ObjectStorageConfigError("Object storage is not configured for direct video uploads.")
  }
  if (!cachedS3) {
    cachedS3 = new S3Client({
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      region: process.env.AWS_REGION,
      credentials: { accessKeyId: process.env.AWS_ACCESS_KEY_ID, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY },
      forcePathStyle: true,
    })
  }
  return cachedS3
}

export async function createStoredUploadUrl(storageKey: string, contentType: string, maxSize: number) {
  if (!shouldUseRemoteObjectStorage()) {
    throw new ObjectStorageConfigError("Direct uploads are available only when the deployment's Neon object storage is configured.")
  }
  return getFilesClient().signedUploadUrl(storageKey, {
    expiresIn: 120,
    contentType,
    minSize: 12,
    maxSize,
  })
}

export async function createStoredReadUrl(storageKey: string, expiresIn = 60 * 60) {
  if (!shouldUseRemoteObjectStorage()) return null
  return getFilesClient().url(storageKey, { expiresIn })
}

export async function inspectStoredVideo(storageKey: string) {
  if (!shouldUseRemoteObjectStorage()) {
    throw new ObjectStorageConfigError("Object storage is unavailable in this environment.")
  }
  const client = getS3Client()
  const head = await client.send(new HeadObjectCommand({ Bucket: OBJECT_STORAGE_BUCKET, Key: storageKey }))
  const object = await client.send(new GetObjectCommand({ Bucket: OBJECT_STORAGE_BUCKET, Key: storageKey, Range: "bytes=0-31" }))
  const prefix = object.Body ? Buffer.from(await object.Body.transformToByteArray()) : Buffer.alloc(0)
  return { sizeBytes: head.ContentLength ?? 0, contentType: head.ContentType ?? "", prefix }
}

export async function promoteStoredVideo(sourceKey: string, destinationKey: string, contentType: string) {
  const client = getS3Client()
  const encodedSourceKey = sourceKey.split("/").map(encodeURIComponent).join("/")
  await client.send(new CopyObjectCommand({
    Bucket: OBJECT_STORAGE_BUCKET,
    Key: destinationKey,
    CopySource: `${OBJECT_STORAGE_BUCKET}/${encodedSourceKey}`,
    MetadataDirective: "REPLACE",
    ContentType: contentType,
  }))
}

export async function listStoredObjects(prefix: string) {
  const client = getS3Client()
  const response = await client.send(new ListObjectsV2Command({ Bucket: OBJECT_STORAGE_BUCKET, Prefix: prefix, MaxKeys: 1000 }))
  return (response.Contents ?? []).flatMap((object) => object.Key && object.LastModified ? [{ key: object.Key, lastModified: object.LastModified }] : [])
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
