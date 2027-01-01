import { useEffect, useRef, useState } from "react"
import { ChevronLeft, ChevronRight, Download, Eye, FileImage, FileText, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
import type { Tree } from "../data/family-validation"
import { useExport } from "../hooks/use-export"
import type { Options } from "../services/export/layout"
import { paintCanvas } from "../services/export/draw"
import type { Sheet } from "../services/export/pagination"

const formats = [
  ["pdf-digital", FileText, "PDF Digital", "Satu halaman, tetap tajam saat diperbesar."],
  ["pdf-print", Printer, "PDF Cetak", "Dibagi per cabang jika satu halaman terlalu kecil."],
  ["png", FileImage, "Gambar PNG HD", "Gambar untuk dibagikan, dengan pilihan 2× atau 3×."],
] as const

function Preview({ sheets, options }: { sheets: Sheet[]; options: Options }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [page, setPage] = useState(0)
  const [offset, setOffset] = useState<number>()
  const { layout, index, title } = sheets[page]
  const wide = layout.width > layout.height * 3
  const detail = wide && offset !== undefined
  function go(next: number) {
    setPage(next)
    setOffset(undefined)
  }
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext("2d")
    if (!canvas || !ctx) return
    const width = detail ? layout.height * 1.5 : layout.width
    const scale = Math.min(1000 / width, 680 / layout.height)
    canvas.width = Math.ceil(width * scale)
    canvas.height = Math.ceil(layout.height * scale)
    ctx.scale(scale, scale)
    if (detail) ctx.translate(-offset * (layout.width - width), 0)
    paintCanvas(ctx, layout, options)
  }, [layout, options, index, detail, offset])
  return <figure className="export-preview">
    {index ? <ul>{index.map(line => <li key={line}>{line}</li>)}</ul>
      : <canvas ref={ref} aria-label={`Pratinjau ${title}`} />}
    {wide && !index && <>
      {detail && <input type="range" aria-label="Geser pratinjau" min={0} max={1} step="any"
        value={offset} onChange={e => setOffset(e.target.valueAsNumber)} />}
      <Button variant="ghost" onClick={() => setOffset(detail ? undefined : .5)}>
        {detail ? "Lihat seluruh pohon" : "Perbesar pratinjau"}
      </Button>
    </>}
    <figcaption>
      {sheets.length > 1 && <Button size="icon" variant="ghost" aria-label="Sebelumnya" disabled={!page}
        onClick={() => go(page-1)}><ChevronLeft /></Button>}
      <span>{title}{sheets.length > 1 && ` · ${page+1}/${sheets.length}`}</span>
      {sheets.length > 1 && <Button size="icon" variant="ghost" aria-label="Berikutnya" disabled={page === sheets.length-1}
        onClick={() => go(page+1)}><ChevronRight /></Button>}
    </figcaption>
    {options.includePhotos && !index && <small>Foto diwakili inisial dalam pratinjau.</small>}
  </figure>
}

export default function ExportDialog({ tree, close }: { tree: Tree; close: () => void }) {
  const { options, change, result, error, progress, download } = useExport(tree, close)
  const [preview, setPreview] = useState(false)
  const { format, imageScale } = options
  const png = format === "png"
  const layout = result?.data.layout
  const count = result?.sheets.length ?? 0
  const zip = png && count > 1
  return <div className="export-form">
    {!preview && <FieldGroup aria-busy={!!progress}>
      <Field>
        <FieldLabel htmlFor="export-scope">Cakupan</FieldLabel>
        <NativeSelect id="export-scope" disabled={!!progress} value={options.scope}
          onChange={e => change({ scope: e.target.value === "all" ? "all" : "current" })}>
          <NativeSelectOption value="current">Tampilan saat ini</NativeSelectOption>
          <NativeSelectOption value="all">Seluruh keluarga</NativeSelectOption>
        </NativeSelect>
        {layout && <small>{layout.nodes.length} anggota · {layout.levels} generasi</small>}
      </Field>
      <FieldSet disabled={!!progress}>
        <FieldLegend variant="label">Format</FieldLegend>
        <div className="export-formats">{formats.map(([value, Icon, label, hint]) =>
          <label key={value}>
            <Icon aria-hidden />
            <span>{label}<small>{hint}</small></span>
            <input type="radio" name="format" value={value} checked={format === value} onChange={() => change({ format: value })} />
          </label>)}</div>
      </FieldSet>
      {format === "pdf-print" && <Field>
        <FieldLabel htmlFor="export-paper">Ukuran kertas</FieldLabel>
        <NativeSelect id="export-paper" value={options.paperSize} disabled={!!progress}
          onChange={e => change({ paperSize: e.target.value === "A3" ? "A3" : "A4" })}>
          <NativeSelectOption value="A4">A4 mendatar</NativeSelectOption>
          <NativeSelectOption value="A3">A3 mendatar</NativeSelectOption>
        </NativeSelect>
      </Field>}
      {png && <Field>
        <FieldLabel htmlFor="export-scale">Kualitas gambar</FieldLabel>
        <NativeSelect id="export-scale" disabled={!!progress} value={imageScale}
          onChange={e => change({ imageScale: e.target.value === "3" ? 3 : 2 })}>
          <NativeSelectOption value="2">HD · 2×</NativeSelectOption>
          <NativeSelectOption value="3">Ultra HD · 3×</NativeSelectOption>
        </NativeSelect>
      </Field>}
      <div className="export-flags">
        <FieldLabel><Checkbox checked={options.includePhotos} disabled={!!progress}
          onCheckedChange={includePhotos => change({ includePhotos })} />Sertakan foto</FieldLabel>
        <FieldLabel><Checkbox checked={options.includeAge} disabled={!!progress}
          onCheckedChange={includeAge => change({ includeAge })} />Sertakan usia</FieldLabel>
      </div>
    </FieldGroup>}
    <p role="status">{progress || error || (!layout ? "Menyiapkan silsilah…" : !png ? `${count} halaman`
      : zip ? `Pohon terlalu besar untuk satu PNG. ZIP berisi satu ringkasan dan ${count-1} gambar detail ${imageScale}×. Untuk satu berkas utuh, pilih PDF Digital.`
      : `${layout.width*imageScale} × ${layout.height*imageScale} px`)}</p>
    {preview && result && <Preview sheets={result.sheets} options={options} />}
    <div className="flex flex-wrap justify-end gap-2">
      <Button variant="outline" disabled={!result || !!progress} aria-expanded={preview} onClick={() => setPreview(!preview)}>
        <Eye data-icon="inline-start" />{preview ? "Kembali" : "Pratinjau"}
      </Button>
      <Button disabled={!result || !!progress} onClick={download}>
        <Download data-icon="inline-start" />{progress ? "Memproses…" : `Unduh ${zip ? "ZIP" : png ? "PNG" : "PDF"}`}
      </Button>
    </div>
  </div>
}
