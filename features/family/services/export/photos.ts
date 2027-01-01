import { fetchPhoto } from "../../api/use-family"
import type { Layout, Progress } from "./layout"

export function canvasBlob(canvas: HTMLCanvasElement, type = "image/png") {
  return new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob)
    else reject(new Error("Gambar terlalu besar. Coba PDF Digital."))
  }, type, .94))
}

async function avatar(id: string) {
  const image = await createImageBitmap(await fetchPhoto(id, false))
  const canvas = document.createElement("canvas")
  try {
    canvas.width = canvas.height = 224
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = "#fff"
    ctx.fillRect(0, 0, 224, 224)
    ctx.beginPath()
    ctx.arc(112, 112, 112, 0, 2 * Math.PI)
    ctx.clip()
    ctx.drawImage(image, 0, 0, 224, 224)
    return await canvasBlob(canvas, "image/jpeg")
  } finally {
    image.close()
    canvas.width = 0
  }
}

export async function loadPhotos(layout: Layout, progress: Progress, signal: AbortSignal) {
  const ids = [...new Set(layout.nodes.map(n => n.photo).filter(Boolean))]
  const photos = new Map<string, Blob>()
  let done = 0
  for (let i = 0; i < ids.length; i += 6) {
    signal.throwIfAborted()
    await Promise.all(ids.slice(i, i+6).map(async id => {
      const blob = await avatar(id).catch(() => null)
      if (blob) photos.set(id, blob)
      progress(`Memuat foto ${++done} dari ${ids.length}…`)
    }))
  }
  return photos
}
