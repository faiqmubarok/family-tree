import { z } from "zod"
import { storedTreeSchema, type FamilyId, type Tree } from "../data/family-validation"
import { fetchPhoto, upload } from "../api/use-family"
import { filename, type Options, type Progress, type Snapshot } from "./export/layout"
import type { Sheet } from "./export/pagination"
import { loadPhotos } from "./export/photos"

async function encodePhoto(id: string, full: boolean) {
  const file = await fetchPhoto(id, full)
  const bytes = new Uint8Array(await file.arrayBuffer())
  return btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""))
}

function decodePhoto(data: string) {
  const content = Uint8Array.from(atob(data), c => c.charCodeAt(0))
  return new File([content], "foto.webp", { type: "image/webp" })
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export async function backupTree(tree: Tree) {
  const photos: Record<string, string> = {}
  const avatars: Record<string, string> = {}
  for (const p of tree.people) {
    if (!p.photo || photos[p.photo]) continue
    const [full, thumb] = await Promise.all([encodePhoto(p.photo, true), encodePhoto(p.photo, false)])
    photos[p.photo] = full
    if (thumb !== full) avatars[p.photo] = thumb
  }
  save(new Blob([JSON.stringify({ tree, photos, avatars })], { type: "application/json" }), `${tree.title}.json`)
}

export async function exportTree(data: Snapshot, sheets: Sheet[], options: Options, progress: Progress, signal: AbortSignal, mobile: boolean) {
  const title = `Silsilah-${filename(data.tree.title)}`
  const photos = options.includePhotos ? await loadPhotos(data.layout, progress, signal) : new Map<string, Blob>()
  signal.throwIfAborted()
  progress("Menyusun dokumen…")
  if (options.format === "png") {
    const { renderPng } = await import("./export/png")
    const blob = await renderPng(sheets, options, photos, progress, signal, mobile)
    signal.throwIfAborted()
    save(blob, `${title}.${sheets.length > 1 ? "zip" : "png"}`)
  } else {
    const { renderPdf } = await import("./export/pdf")
    const blob = await renderPdf(sheets, options, photos, progress, signal)
    signal.throwIfAborted()
    save(blob, `${title}-${options.format === "pdf-print" ? `Cetak-${options.paperSize}` : "Digital"}.pdf`)
  }
}

const backupSchema = z.object({
  tree: storedTreeSchema, photos: z.record(z.uuid(), z.base64().max(1500000)),
  avatars: z.record(z.uuid(), z.base64().max(30000)).default({}),
})
export async function restoreTree(id: FamilyId, file: File) {
  const { tree, photos, avatars } = backupSchema.parse(JSON.parse(await file.text()))
  const replacements = new Map<string, string>()
  for (const p of tree.people) {
    const old = p.photo
    if (!old) continue
    if (!replacements.has(old)) {
      replacements.set(old, await upload(id, decodePhoto(photos[old]), avatars[old] ? decodePhoto(avatars[old]) : undefined))
    }
    p.photo = replacements.get(old)!
  }
  return tree
}
