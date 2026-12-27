import { z } from "zod"
import parsePhoneNumber, { getCountries, type CountryCode } from "libphonenumber-js/max"
import { personSchema } from "./family-validation"

export const educationLevels = [
  "Belum sekolah", "Tidak sekolah", "SD / MI", "SMP / MTs", "SMA / SMK / MA",
  "D1", "D2", "D3", "D4", "S1", "S2", "S3", "Profesi", "Lainnya",
]

export function parseMobile(value: string, country?: CountryCode) {
  if (!/^\+?[\d ().-]+$/.test(value)) return
  const phone = parsePhoneNumber(value, { defaultCountry: country, extract: false })
  if (!phone?.country || (country && phone.country !== country)) return
  const type = phone.getType()
  if (type === "MOBILE" || type === "FIXED_LINE_OR_MOBILE") return phone
}

export function phoneFields(value: string) {
  const mobile = parseMobile(value, value.startsWith("+") ? undefined : "ID")
  return { country: mobile?.country ?? "ID", phone: mobile?.nationalNumber ?? value }
}

const form = personSchema.safeExtend({ country: z.enum(getCountries()) })
export type MemberFields = z.input<typeof form>

export function memberSchema(previousPhone = "") {
  return form.superRefine(({ country, phone }, ctx) => {
    if (!phone || parseMobile(phone, country)) return
    // Nomor lama boleh dipertahankan saat hanya mengedit kolom lain.
    if (country === "ID" && phone === previousPhone) return
    ctx.addIssue({
      code: "custom", path: ["phone"],
      message: country === "ID"
        ? "Masukkan nomor HP Indonesia yang valid, misalnya 0812 3456 7890."
        : "Periksa nomor HP dan kode negara yang dipilih.",
    })
  }).transform(({ country, ...person }) => ({
    ...person, phone: parseMobile(person.phone, country)?.number ?? person.phone,
  }))
}
