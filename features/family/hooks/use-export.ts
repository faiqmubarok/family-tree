import { useEffect, useRef, useState } from "react"
import { useReactFlow } from "@xyflow/react"
import { toast } from "sonner"
import type { Tree } from "../data/family-validation"
import { exportTree } from "../services/export"
import { snapshot, type Options, type Snapshot } from "../services/export/layout"
import { paginate, type Sheet } from "../services/export/pagination"

const defaults: Options = {
  format: "pdf-digital", scope: "current", includeAge: true, includePhotos: true, paperSize: "A4", imageScale: 2,
}

export function useExport(tree: Tree, close: () => void) {
  const { getNodes } = useReactFlow()
  // Kunci sumber agar pratinjau dan unduhan memakai revisi yang sama.
  const [source] = useState(() => ({
    tree, positions: new Map(getNodes().map(n => [n.id, n.position])),
    mobile: matchMedia("(max-width: 700px)").matches,
  }))
  const [options, setOptions] = useState(defaults)
  const [result, setResult] = useState<{ data: Snapshot; sheets: Sheet[] }>()
  const [error, setError] = useState("")
  const [progress, setProgress] = useState("")
  const job = useRef<AbortController | null>(null)
  const { scope, format, imageScale, paperSize } = options
  useEffect(() => {
    let active = true
    snapshot(source.tree, scope === "current" ? source.positions : undefined).then(data => {
      if (!active) return
      const sheets = paginate(data, { ...defaults, scope, format, imageScale, paperSize }, source.mobile)
      setResult({ data, sheets })
    }).catch(() => {
      if (active) setError("Tata letak gagal disiapkan. Coba cakupan atau format lain.")
    })
    return () => { active = false }
  }, [source, scope, format, imageScale, paperSize])
  useEffect(() => () => job.current?.abort(), [])

  function change(next: Partial<Options>) {
    if (job.current) return
    const updated = { ...options, ...next }
    if (updated.scope !== scope || updated.format !== format || updated.paperSize !== paperSize || updated.imageScale !== imageScale) {
      setResult(undefined)
      setError("")
    }
    setOptions(updated)
  }
  async function download() {
    if (!result || job.current) return
    const controller = new AbortController()
    job.current = controller
    setProgress("Menyiapkan silsilah…")
    try {
      await exportTree(result.data, result.sheets, options, setProgress, controller.signal, source.mobile)
      if (!controller.signal.aborted) close()
    } catch {
      if (!controller.signal.aborted) toast.error(options.format === "png"
        ? "Gambar gagal dibuat. Coba PDF Digital atau pilih cabang yang lebih kecil."
        : "PDF gagal dibuat. Periksa koneksi atau coba lagi tanpa foto.")
    } finally {
      job.current = null
      setProgress("")
    }
  }
  return { options, change, result, error, progress, download }
}
