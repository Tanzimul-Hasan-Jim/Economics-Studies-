"use client"

const THUMBNAIL_WIDTH = 1280
const THUMBNAIL_HEIGHT = 720

/** Frame uploaded course and lesson art in the standard YouTube 16:9 size. */
export async function prepareThumbnailImage(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file

  const objectUrl = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = objectUrl
    await image.decode()
    if (!image.naturalWidth || !image.naturalHeight) throw new Error("This image could not be read.")

    const canvas = document.createElement("canvas")
    canvas.width = THUMBNAIL_WIDTH
    canvas.height = THUMBNAIL_HEIGHT
    const context = canvas.getContext("2d")
    if (!context) throw new Error("Your browser could not prepare this thumbnail.")

    // Use a soft, blurred version to fill the frame, then keep the full source
    // image sharp in front so faces, titles, and edge details are not cropped.
    const coverScale = Math.max(THUMBNAIL_WIDTH / image.naturalWidth, THUMBNAIL_HEIGHT / image.naturalHeight)
    const coverWidth = image.naturalWidth * coverScale
    const coverHeight = image.naturalHeight * coverScale
    context.fillStyle = "#0f172a"
    context.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT)
    context.save()
    context.filter = "blur(28px)"
    context.globalAlpha = 0.55
    context.drawImage(image, (THUMBNAIL_WIDTH - coverWidth) / 2, (THUMBNAIL_HEIGHT - coverHeight) / 2, coverWidth, coverHeight)
    context.restore()
    const containScale = Math.min(THUMBNAIL_WIDTH / image.naturalWidth, THUMBNAIL_HEIGHT / image.naturalHeight)
    const width = image.naturalWidth * containScale
    const height = image.naturalHeight * containScale
    context.drawImage(image, (THUMBNAIL_WIDTH - width) / 2, (THUMBNAIL_HEIGHT - height) / 2, width, height)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("This image could not be converted.")), "image/jpeg", 0.9)
    })
    const name = `${file.name.replace(/\.[^.]+$/, "") || "thumbnail"}.jpg`
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() })
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}
