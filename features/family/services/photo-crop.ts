import { photoPixels, photoSide } from "../data/photo-validation"

export const centered = { x: 0, y: 0, zoom: 1 }
export type Crop = typeof centered
export type PhotoDraft = { image: HTMLImageElement; crop: Crop; original?: File }
type Dimensions = Pick<HTMLImageElement, "naturalWidth" | "naturalHeight">

export async function readPhoto(file: File): Promise<PhotoDraft> {
  const image = new Image()
  const url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
  } finally {
    URL.revokeObjectURL(url)
  }
  if (image.naturalWidth * image.naturalHeight > photoPixels) throw new Error("Resolusi foto terlalu tinggi.")
  return { image, crop: centered, original: file }
}

// Pergeseran diukur dalam piksel foto asli agar pratinjau dan hasil potong sama.
export function bounds(image: Dimensions, zoom: number) {
  const { naturalWidth: width, naturalHeight: height } = image
  const side = Math.min(width, height) / zoom
  return { side, x: (width - side) / 2, y: (height - side) / 2 }
}

export function clampCrop(image: Dimensions, crop: Crop): Crop {
  const { x, y } = bounds(image, crop.zoom)
  return { zoom: crop.zoom, x: Math.max(-x, Math.min(x, crop.x)), y: Math.max(-y, Math.min(y, crop.y)) }
}

export function drawPhoto(canvas: HTMLCanvasElement, image: HTMLImageElement, crop: Crop) {
  const { x, y, side } = bounds(image, crop.zoom)
  const context = canvas.getContext("2d")!
  context.clearRect(0, 0, canvas.width, canvas.height)
  context.imageSmoothingQuality = "high"
  context.drawImage(image, x - crop.x, y - crop.y, side, side, 0, 0, canvas.width, canvas.height)
}

export async function croppedFile({ image, crop, original }: PhotoDraft) {
  if (!crop.x && !crop.y && crop.zoom === 1) return original
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = photoSide
  drawPhoto(canvas, image, crop)
  // PNG menghindari kompresi lossy ganda sebelum server membuat WebP.
  return new Promise<File>((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(new File([blob], "profil.png", { type: "image/png" }))
      else reject(new Error("Foto gagal dipotong. Coba lagi."))
    }, "image/png")
  })
}
