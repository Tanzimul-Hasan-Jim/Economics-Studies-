export function getBookCoverDisplaySize(
  sourceWidth: number,
  sourceHeight: number,
  targetHeight: number,
  maxWidth = 220,
) {
  const validDimensions = sourceWidth > 0 && sourceHeight > 0
  const width = validDimensions ? sourceWidth : 2
  const height = validDimensions ? sourceHeight : 3
  const scale = Math.min(targetHeight / height, maxWidth / width)

  return { width: width * scale, height: height * scale }
}
