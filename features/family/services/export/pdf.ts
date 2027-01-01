import { PDFDocument, rgb, type PDFImage } from "pdf-lib"
import fontkit from "@pdf-lib/fontkit"
import { background, draw, fitText } from "./draw"
import { digitalSize, type Options, type Progress } from "./layout"
import { paper, type Sheet } from "./pagination"

function color(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  return rgb((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

async function fontFile(weight: string) {
  const response = await fetch(`/PlusJakartaSans-${weight}.ttf`)
  if (!response.ok) throw new Error("Font PDF gagal dimuat. Periksa koneksi dan coba lagi.")
  return response.arrayBuffer()
}

export async function renderPdf(sheets: Sheet[], options: Options, photos: Map<string, Blob>, progress: Progress,
  signal: AbortSignal, loadFont = fontFile) {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const [regular, bold] = await Promise.all(["Regular", "Bold"].map(async weight =>
    doc.embedFont(await loadFont(weight), { subset: true, features: { liga: false } })))
  const supported = new Set(bold.getCharacterSet())
  const safe = (text: string) => Array.from(text.normalize().replace(/\s+/g, " "), char =>
    supported.has(char.codePointAt(0)!) ? char : "?").join("")
  const images = new Map<string, PDFImage>()
  for (const [id, blob] of photos) {
    signal.throwIfAborted()
    images.set(id, await doc.embedJpg(await blob.arrayBuffer()))
  }
  const print = options.format === "pdf-print"
  for (const [i, sheet] of sheets.entries()) {
    signal.throwIfAborted()
    progress(`Menyusun halaman ${i+1} dari ${sheets.length}…`)
    if (i % 4 === 0) await new Promise(resolve => setTimeout(resolve, 0))
    const { layout } = sheet
    const digital = digitalSize(layout)
    const { width, height } = print ? paper[options.paperSize] : digital
    const page = doc.addPage([width, height])
    const scale = print ? Math.min(1, (width - 56) / layout.width, (height - 112) / layout.height) : digital.scale
    const left = (width - layout.width * scale) / 2
    const top = (height + layout.height * scale) / 2
    const X = (x: number) => left + x * scale
    const Y = (y: number) => top - y * scale
    if (print) {
      const label = (value: string, y: number, size: number, max: number) => {
        const font = size > 12 ? bold : regular
        page.drawText(fitText(safe(value), max, s => font.widthOfTextAtSize(s, size)),
          { x: 28, y, size, font, color: color("#192825") })
      }
      label(sheet.title, height - 40, 16, width - 56)
      label(sheet.reference ?? "", 30, 10, width - 160)
      page.drawText(`${i+1} / ${sheets.length}`, { x: width - 94, y: 30, size: 10, font: bold })
      if (sheet.index) {
        sheet.index.forEach((entry, j) => label(entry, height - 78 - j * 20, 11, width - 56))
        continue
      }
    } else page.drawRectangle({ width, height, color: color(background) })
    draw({
      path(d, x, y, fill, stroke, borderWidth, borderDashArray) {
        page.drawSvgPath(d, { x: X(x), y: Y(y), scale, color: fill ? color(fill) : undefined,
          borderColor: stroke ? color(stroke) : undefined, borderWidth, borderDashArray })
      },
      circle(x, y, radius, fill) {
        page.drawCircle({ x: X(x), y: Y(y), size: radius * scale, color: color(fill) })
      },
      measure: name => bold.widthOfTextAtSize(safe(name), 16),
      text(value, x, y, size, fill, heavy) {
        const font = heavy ? bold : regular
        const text = safe(value)
        page.drawText(text, { x: X(x - font.widthOfTextAtSize(text, size) / 2), y: Y(y),
          font, size: size * scale, color: color(fill) })
      },
      image(id, x, y) {
        const image = images.get(id)
        if (image) page.drawImage(image, { x: X(x), y: Y(y+74), width: 74*scale, height: 74*scale })
        return !!image
      },
    }, layout, options)
  }
  progress("Menyiapkan unduhan…")
  return new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" })
}
