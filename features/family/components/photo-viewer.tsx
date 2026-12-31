import Image from "next/image"
import { useRef, useState, type PointerEvent } from "react"
import { Minus, Plus, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import type { Person } from "../data/family-validation"
import { Portrait, photoUrl } from "./portrait"

type Point = { x: number; y: number }
const initial = { x: 0, y: 0, zoom: 1 }

function gesture(points: Map<number, Point>) {
  const [a, b = a] = points.values()
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.hypot(a.x - b.x, a.y - b.y) }
}

function Viewer({ person }: { person: Person }) {
  const [view, setView] = useState(initial)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const pointers = useRef(new Map<number, Point>())
  const tap = useRef<{ time: number; point: Point } | null>(null)
  const start = useRef<Point | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const image = useRef<HTMLImageElement>(null)

  function move(scale: number, dx = 0, dy = 0, origin?: Point) {
    const box = frame.current?.getBoundingClientRect(), img = image.current
    if (!box || !img?.naturalWidth) return
    const fit = Math.min(box.width / img.naturalWidth, box.height / img.naturalHeight)
    setView(prev => {
      const zoom = Math.min(5, Math.max(1, prev.zoom * scale))
      const ratio = zoom / prev.zoom
      function clamp(value: number, size: number, viewport: number) {
        const limit = Math.max(0, (size * fit * zoom - viewport) / 2)
        return Math.min(limit, Math.max(-limit, value))
      }
      const x = origin ? origin.x - box.left - box.width / 2 : 0
      const y = origin ? origin.y - box.top - box.height / 2 : 0
      return {
        zoom,
        x: clamp(prev.x * ratio + x * (1 - ratio) + dx, img.naturalWidth, box.width),
        y: clamp(prev.y * ratio + y * (1 - ratio) + dy, img.naturalHeight, box.height),
      }
    })
  }
  function release(e: PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(e.pointerId)) return
    const point = { x: e.clientX, y: e.clientY }
    if (start.current && e.type === "pointerup" && Math.hypot(start.current.x - point.x, start.current.y - point.y) < 8) {
      const last = tap.current
      if (last && e.timeStamp - last.time < 350 && Math.hypot(last.point.x - point.x, last.point.y - point.y) < 32) {
        move(view.zoom === 1 ? 2.5 : 1 / view.zoom, 0, 0, point)
        tap.current = null
      } else tap.current = { time: e.timeStamp, point }
    }
    start.current = null
  }

  return <DialogContent className="photo-viewer" showCloseButton={false}>
    <header>
      <DialogTitle className="truncate">{person.name}</DialogTitle>
      <DialogClose render={<Button variant="ghost" size="icon" aria-label="Tutup foto" />}><X /></DialogClose>
    </header>
    <div ref={frame} className="viewer-frame" tabIndex={0} role="region"
      aria-label="Foto. Ketuk dua kali untuk zoom, geser atau gunakan tombol panah."
      onKeyDown={e => {
        const arrows: Record<string, [number, number]> = {
          ArrowUp: [0, -40], ArrowDown: [0, 40], ArrowLeft: [-40, 0], ArrowRight: [40, 0],
        }
        if (arrows[e.key]) { e.preventDefault(); move(1, ...arrows[e.key]) }
      }}
      onWheel={e => move(Math.exp(-e.deltaY / 500), 0, 0, { x: e.clientX, y: e.clientY })}
      onPointerDown={e => {
        if (e.button !== 0 || pointers.current.size >= 2) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const point = { x: e.clientX, y: e.clientY }
        start.current = pointers.current.size ? null : point
        pointers.current.set(e.pointerId, point)
      }}
      onPointerMove={e => {
        const points = pointers.current
        if (!points.has(e.pointerId)) return
        const prev = gesture(points)
        points.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const next = gesture(points)
        move(prev.distance ? next.distance / prev.distance : 1, next.x - prev.x, next.y - prev.y, prev)
      }}
      onPointerUp={release} onLostPointerCapture={release} onPointerCancel={release}>
      {status !== "ready" && <span role="status">{status === "loading" ? "Memuat foto…" : "Foto tidak dapat dimuat. Tutup dan coba lagi."}</span>}
      {status !== "error" && <Image ref={image} unoptimized fill draggable={false} alt={`Foto ${person.name}`}
        src={`${photoUrl(person.photo)}&size=full`} onLoad={() => setStatus("ready")} onError={() => setStatus("error")}
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }} />}
    </div>
    <footer>
      <Button variant="ghost" size="icon" disabled={view.zoom <= 1} aria-label="Perkecil" onClick={() => move(.8)}><Minus /></Button>
      <Button variant="ghost" aria-label="Atur ulang zoom" onClick={() => setView(initial)}>{Math.round(view.zoom * 100)}%</Button>
      <Button variant="ghost" size="icon" disabled={status !== "ready" || view.zoom >= 5} aria-label="Perbesar" onClick={() => move(1.25)}><Plus /></Button>
    </footer>
  </DialogContent>
}

export function ProfilePhoto({ person }: { person: Person }) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState("")
  if (!person.photo || failed === person.photo) return <Portrait person={{ ...person, photo: "" }} badge />
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger className="viewer-trigger" aria-label={`Perbesar foto ${person.name}`}>
      <Portrait person={person} badge onFailure={() => setFailed(person.photo)} />
    </DialogTrigger>
    {open && <Viewer person={person} />}
  </Dialog>
}
