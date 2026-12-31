import sharp from "sharp"
import { fullSide, photoPixels, photoSide } from "../data/photo-validation"

async function compress(input: Buffer, size: number, limit: number, square: boolean) {
  const image = sharp(input, { limitInputPixels: photoPixels }).rotate()
  for (const [factor, quality] of [[1, 84], [1, 72], [.85, 64], [.66, 58], [.5, 50], [.32, 45]]) {
    const side = Math.round(size * factor)
    const output = await image.clone().resize(side, side, {
      fit: square ? "cover" : "inside", withoutEnlargement: !square,
    }).webp({ quality }).toBuffer()
    if (output.length <= limit) return output
  }
  throw new Error("Foto terlalu kompleks untuk dikompresi.")
}

export async function photoFiles(file: File, avatar?: File) {
  const original = Buffer.from(await file.arrayBuffer())
  const thumb = await compress(avatar ? Buffer.from(await avatar.arrayBuffer()) : original, photoSide, 20_000, true)
  const full = await compress(original, fullSide, 180_000, false)
  return { thumb, full }
}

// PostgreSQL lokal menyimpan dua WebP dalam satu kolom. Foto lama hanya satu WebP.
export function packPhoto({ thumb, full }: Awaited<ReturnType<typeof photoFiles>>) {
  const header = Buffer.alloc(4)
  header.writeUInt32BE(thumb.length)
  return Buffer.concat([header, thumb, full])
}

export function unpackPhoto(bytes: Uint8Array) {
  const content = Buffer.from(bytes)
  if (content.toString("ascii", 0, 4) === "RIFF") return { thumb: content, full: undefined }
  const end = 4 + content.readUInt32BE()
  if (end >= content.length) throw new Error("Foto lokal rusak.")
  return { thumb: content.subarray(4, end), full: content.subarray(end) }
}
