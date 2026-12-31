import { useLayoutEffect, useRef, useState } from "react"
import { RotateCcw, ZoomIn } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { photoSide } from "../data/photo-validation"
import { bounds, centered, clampCrop, drawPhoto, type Crop, type PhotoDraft } from "../services/photo-crop"

export function PhotoPreview({ image, crop }: Pick<PhotoDraft, "image" | "crop">) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => { drawPhoto(ref.current!, image, crop) }, [image, crop])
  return <canvas ref={ref} width={photoSide} height={photoSide} role="img" aria-label="Pratinjau foto profil" />
}

type Props = { source: PhotoDraft; apply: (draft: PhotoDraft) => void; close: () => void }
export default function PhotoEditor({ source, apply, close }: Props) {
  const { image } = source
  const [crop, setCrop] = useState(source.crop)
  const drag = useRef<{ id: number; x: number; y: number; start: Crop } | null>(null)
  const { side } = bounds(image, crop.zoom)
  function move(start: Crop, dx: number, dy: number) {
    setCrop(clampCrop(image, { ...start, x: start.x + dx, y: start.y + dy }))
  }

  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="popup photo-editor">
      <DialogTitle>Atur foto</DialogTitle>
      <button type="button" className="crop-frame" aria-label="Posisi foto" aria-describedby="crop-help"
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: crop }
        }}
        onPointerMove={e => {
          const d = drag.current
          if (d?.id !== e.pointerId) return
          const scale = side / e.currentTarget.clientWidth
          move(d.start, (e.clientX - d.x) * scale, (e.clientY - d.y) * scale)
        }}
        onPointerUp={e => {
          const d = drag.current
          if (d?.id !== e.pointerId) return
          drag.current = null
          if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) {
            const box = e.currentTarget.getBoundingClientRect()
            move(d.start, (.5 - (e.clientX - box.left) / box.width) * side, (.5 - (e.clientY - box.top) / box.height) * side)
          }
        }}
        onLostPointerCapture={() => { drag.current = null }}
        onClick={e => { if (!e.detail) setCrop({ ...centered, zoom: crop.zoom }) }}
        onKeyDown={e => {
          const step = side / 32
          const offset: Record<string, [number, number]> = {
            ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
          }
          if (offset[e.key]) {
            e.preventDefault()
            move(crop, ...offset[e.key])
          }
        }}>
        <PhotoPreview image={image} crop={crop} />
      </button>
      <p id="crop-help">Geser foto, ketuk bagian yang ingin ditengahkan, atau gunakan tombol panah.</p>
      <div className="crop-zoom">
        <ZoomIn aria-hidden />
        <input type="range" min="1" max="3" step="0.01" aria-label="Perbesar foto" value={crop.zoom}
          aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
          onChange={e => setCrop(clampCrop(image, { ...crop, zoom: e.target.valueAsNumber }))} />
        <span>{Math.round(crop.zoom * 100)}%</span>
        <Button type="button" variant="ghost" size="icon" aria-label="Atur ulang foto" title="Atur ulang foto"
          onClick={() => setCrop(centered)}><RotateCcw /></Button>
      </div>
      <div className="row justify-end">
        <Button type="button" variant="outline" onClick={close}>Batal</Button>
        <Button type="button" onClick={() => apply({ ...source, crop })}>Terapkan</Button>
      </div>
    </DialogContent>
  </Dialog>
}
