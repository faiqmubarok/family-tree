import { getNodesBounds, type Node } from "@xyflow/react"
import { z } from "zod"
import { treeSchema, type FamilyId, type Tree } from "../data/family-validation"
import { upload } from "../api/use-family"

function save(url: string, filename: string) {
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
}

export async function exportTree(tree: Tree, type: "image" | "pdf" | "backup", nodes: Node[]) {
  if (type === "backup") {
    const photos: Record<string, string> = {}
    for (const p of tree.people) {
      if (!p.photo || photos[p.photo]) continue
      const res = await fetch(`/api/photo?id=${p.photo}`)
      if (!res.ok) throw new Error("Gagal mencadangkan foto.")
      const bytes = new Uint8Array(await res.arrayBuffer())
      photos[p.photo] = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(""))
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify({ tree, photos })], { type: "application/json" }))
    save(url, `${tree.title}.json`)
    setTimeout(() => URL.revokeObjectURL(url), 10000)
    return
  }
  const target = document.querySelector<HTMLElement>(".react-flow__viewport")
  if (!target || !nodes.length) throw new Error("Buka pohon terlebih dahulu.")
  const { toPng } = await import("html-to-image")
  const bounds = getNodesBounds(nodes)
  const width = bounds.width + 96, height = bounds.height + 96
  const url = await toPng(target, {
    backgroundColor: getComputedStyle(document.body).getPropertyValue("--canvas").trim(),
    width, height, pixelRatio: Math.min(2, 12000 / Math.max(width, height)),
    style: { transform: `translate(${48 - bounds.x}px,${48 - bounds.y}px)` },
    filter: el => !el.classList?.contains("fold"),
  })
  if (type === "image") return save(url, `${tree.title}.png`)
  const image = new Image()
  image.className = "print-tree"
  image.src = url
  await image.decode()
  document.body.appendChild(image)
  window.print()
  image.remove()
}

const backupSchema = z.object({
  tree: treeSchema, photos: z.record(z.uuid(), z.base64().max(1500000)),
})
export async function restoreTree(id: FamilyId, file: File) {
  const { tree, photos } = backupSchema.parse(JSON.parse(await file.text()))
  const replacements = new Map<string, string>()
  for (const p of tree.people) {
    const old = p.photo
    if (!old) continue
    if (!replacements.has(old)) {
      const content = Uint8Array.from(atob(photos[old]), c => c.charCodeAt(0))
      replacements.set(old, await upload(id, new File([content], "foto.webp", { type: "image/webp" })))
    }
    p.photo = replacements.get(old)!
  }
  return tree
}
