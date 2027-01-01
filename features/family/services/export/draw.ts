import { card } from "../layout"
import type { Layout, Options } from "./layout"

type Painter = {
  path(d: string, x: number, y: number, fill?: string, stroke?: string, width?: number, dash?: number[]): void
  circle(x: number, y: number, radius: number, fill: string): void
  text(value: string, x: number, baseline: number, size: number, color: string, bold: boolean): void
  measure(name: string): number
  image(id: string, x: number, y: number): boolean
}
const white = "#ffffff", pink = "#e96582"
export const background = "#f6f9f8"
const { width: w, height: h } = card
const box = `M16 0 H${w-16} Q${w} 0 ${w} 16 V${h-16} Q${w} ${h} ${w-16} ${h} H16 Q0 ${h} 0 ${h-16} V16 Q0 0 16 0 Z`
const heart = "M0 8 L-7 1 C-12 -5 -5 -11 0 -6 C5 -11 12 -5 7 1 Z"

export function fitText(text: string, max: number, measure: Painter["measure"]) {
  if (measure(text) <= max) return text
  const chars = Array.from(text)
  let lo = 0, hi = chars.length
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (measure(chars.slice(0, mid).join("") + "…") <= max) lo = mid
    else hi = mid - 1
  }
  return chars.slice(0, lo).join("").trimEnd() + "…"
}

function nameLines(name: string, measure: Painter["measure"]) {
  const max = w - 16
  if (measure(name) <= max) return [name]
  const prefix = fitText(name, max, measure).slice(0, -1)
  const first = prefix.lastIndexOf(" ") > 0 ? prefix.slice(0, prefix.lastIndexOf(" ")) : prefix
  return [first, fitText(name.slice(first.length).trimStart(), max, measure)]
}

// Semua koordinat memakai piksel tata letak, dengan titik asal kiri atas.
export function draw(p: Painter, layout: Layout, options: Options) {
  for (const line of layout.lines) p.path(line.d, 0, 0, undefined, "#93aaa6", 2.2, line.dash)
  for (const { x, y, former } of layout.pairs) {
    p.circle(x, y, 17, white)
    p.path(heart, x, y, pink)
    if (former) p.path("M1 -7 L-2 -1 L2 1 L-1 8", x, y, undefined, white, 2)
  }
  for (const n of layout.nodes) {
    p.path(box, n.x, n.y, white, "#dee5e3", 1)
    const x = n.x + w / 2
    const names = nameLines(n.name.replace(/\s+/g, " "), p.measure)
    const age = options.includeAge && n.age
    const y = n.y + (h - 74 - 6 - names.length * 19 - (age ? 19 : 0)) / 2 + 37
    if (!options.includePhotos || !n.photo || !p.image(n.photo, x - 37, y - 37)) {
      p.circle(x, y, 37, "#e0f5ed")
      p.text(n.initials, x, y + 8, 23, "#056348", true)
    }
    if (n.gender) {
      const male = n.gender === "M"
      p.circle(x + 27, y + 26, 12, white)
      p.circle(x + 27, y + 26, 10, male ? "#438ee3" : pink)
      p.path(male ? "M1 -5 H5 V-1 M5 -5 L1 -1" : "M0 1 V6 M-3 4 H3", x + 27, y + 26, undefined, white, 1.6)
      p.path("M-3.5 0 C-3.5 -4.7 3.5 -4.7 3.5 0 C3.5 4.7 -3.5 4.7 -3.5 0 Z", x + (male ? 25 : 27), y + (male ? 28 : 24), undefined, white, 1.6)
    }
    names.forEach((name, i) => p.text(name, x, y + 58 + i * 19, 16, "#192825", true))
    if (age) p.text(age, x, y + 58 + names.length * 19, 14, "#5b6967", false)
  }
}

export function paintCanvas(ctx: CanvasRenderingContext2D, layout: Layout, options: Options, photos?: Map<string, ImageBitmap>) {
  ctx.fillStyle = background
  ctx.fillRect(0, 0, layout.width, layout.height)
  ctx.textAlign = "center"
  const font = (size: number, bold: boolean) => `${bold ? 700 : 400} ${size}px "Plus Jakarta Sans Variable", sans-serif`
  draw({
    path(d, x, y, fill, stroke, width, dash) {
      ctx.save()
      ctx.translate(x, y)
      const path = new Path2D(d)
      if (fill) { ctx.fillStyle = fill; ctx.fill(path) }
      if (stroke) {
        ctx.strokeStyle = stroke
        ctx.lineWidth = width ?? 1
        ctx.setLineDash(dash ?? [])
        ctx.stroke(path)
      }
      ctx.restore()
    },
    circle(x, y, r, fill) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 2 * Math.PI)
      ctx.fillStyle = fill
      ctx.fill()
    },
    measure(name) { ctx.font = font(16, true); return ctx.measureText(name).width },
    text(value, x, y, size, color, bold) {
      ctx.font = font(size, bold)
      ctx.fillStyle = color
      ctx.fillText(value, x, y)
    },
    image(id, x, y) {
      const photo = photos?.get(id)
      if (photo) ctx.drawImage(photo, x, y, 74, 74)
      return !!photo
    },
  }, layout, options)
}
