import { paintCanvas } from "./draw"
import { filename, type Layout, type Options, type Progress } from "./layout"
import { safeSize, type Sheet } from "./pagination"
import { canvasBlob } from "./photos"

async function image(layout: Layout, options: Options, photos: Map<string, Blob>, scale: number, signal: AbortSignal) {
  const canvas = document.createElement("canvas")
  const images = new Map<string, ImageBitmap>()
  try {
    canvas.width = Math.ceil(layout.width * scale)
    canvas.height = Math.ceil(layout.height * scale)
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("Memori gambar tidak cukup. Coba PDF Digital.")
    ctx.scale(scale, scale)
    const ids = [...new Set(layout.nodes.map(n => n.photo).filter(id => photos.has(id)))]
    for (let i = 0; i < ids.length; i += 6) {
      signal.throwIfAborted()
      await Promise.all(ids.slice(i, i+6).map(async id => {
        const bitmap = await createImageBitmap(photos.get(id)!).catch(() => null)
        if (bitmap) images.set(id, bitmap)
      }))
    }
    paintCanvas(ctx, layout, options, images)
    return await canvasBlob(canvas)
  } finally {
    images.forEach(bitmap => bitmap.close())
    canvas.width = canvas.height = 0
  }
}

export async function renderPng(sheets: Sheet[], options: Options, photos: Map<string, Blob>, progress: Progress,
  signal: AbortSignal, mobile: boolean) {
  await document.fonts.ready
  const scale = options.imageScale
  if (sheets.length === 1 && safeSize(sheets[0].layout, scale, mobile))
    return image(sheets[0].layout, options, photos, scale, signal)
  const { Zip, ZipPassThrough } = await import("fflate")
  const parts: BlobPart[] = []
  const zip = new Zip((error, chunk) => {
    if (error) throw error
    parts.push(new Uint8Array(chunk))
  })
  try {
    for (const [i, sheet] of sheets.entries()) {
      signal.throwIfAborted()
      progress(`Membuat gambar ${i+1} dari ${sheets.length}…`)
      const { layout } = sheet
      // Hanya peta pembuka yang diperkecil. Detail cabang tetap pada skala pilihan.
      const ratio = i ? scale : Math.min(1, 4096 / Math.max(layout.width, layout.height), Math.sqrt(4_000_000 / (layout.width * layout.height)))
      if (!safeSize(layout, ratio, mobile)) throw new Error("Gambar terlalu besar. Gunakan PDF Digital.")
      const blob = await image(layout, options, i ? photos : new Map(), ratio, signal)
      const file = new ZipPassThrough(`${String(i+1).padStart(3, "0")}-${filename(sheet.title)}.png`)
      zip.add(file)
      file.push(new Uint8Array(await blob.arrayBuffer()), true)
    }
    zip.end()
    return new Blob(parts, { type: "application/zip" })
  } finally {
    zip.terminate()
  }
}
