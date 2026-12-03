import path from "path"
import { NextResponse } from "next/server"

import { readStoredObject } from "@/lib/object-storage"

export const runtime = "nodejs"

const contentTypes: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
}

export async function GET(_request: Request, { params }: { params: Promise<{ filename: string }> }) {
  const { filename } = await params
  if (!/^[0-9a-f-]{36}\.(?:jpg|png|webp)$/i.test(filename)) {
    return NextResponse.json({ error: "Site image not found." }, { status: 404 })
  }
  const extension = path.extname(filename).toLowerCase()
  const image = await readStoredObject(`site-images/${filename}`)
  if (!image) {
    return NextResponse.json({ error: "Site image not found." }, { status: 404 })
  }
  return new Response(new Uint8Array(image), {
    headers: {
      "Content-Type": contentTypes[extension],
      "Content-Length": String(image.byteLength),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  })
}
