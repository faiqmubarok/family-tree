export const photoTypes = ["image/jpeg", "image/png", "image/webp"]
export const photoHint = "JPG, PNG, atau WebP. Maksimal 2 MB. Potongan hanya untuk avatar. Foto utuh dapat dilihat keluarga."
export const photoPixels = 40_000_000
export const photoSide = 256
export const fullSide = 1280

export function photoError(file: File) {
  if (!photoTypes.includes(file.type)) return "Pilih foto JPG, PNG, atau WebP."
  if (file.size > 2 * 1024 * 1024) return "Foto terlalu besar. Pilih foto berukuran maksimal 2 MB."
  if (!file.size) return "Berkas kosong. Pilih foto lain."
}
