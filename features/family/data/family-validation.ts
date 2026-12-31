import { z } from "zod"

export const familyId = z.literal("family")
export type FamilyId = z.infer<typeof familyId>
const id = z.string().regex(/^[a-z0-9-]{1,64}$/i)
const short = z.string().trim().max(120, "Maksimal 120 karakter.")
const indonesiaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" })
export const todayISO = () => indonesiaDate.format(new Date())
const date = z.string().trim().refine(value => {
  if (!value) return true
  if (!/^\d{4}(-\d{2}-\d{2})?$/.test(value)) return false
  const iso = value.length === 4 ? `${value}-01-01` : value
  const parsed = new Date(iso)
  return parsed.getUTCFullYear() > 0 && parsed.toISOString().startsWith(iso) && iso <= todayISO()
}, "Gunakan tahun atau tanggal TTTT-BB-HH yang sudah lewat.")

// Hanya kolom ini yang boleh diisi sendiri oleh anggota.
export const profileFields = z.object({
  name: short.min(1, "Isi nama anggota."),
  nickname: short,
  gender: z.enum(["M", "F", ""]),
  birth: z.string().trim().refine(value => !value ||
    (/^\d{4}$/.test(value) && value !== "0000" && value <= todayISO().slice(0, 4)),
  "Masukkan tahun lahir empat digit yang tidak melebihi tahun ini."),
  city: short,
  work: short,
  education: short,
  phone: short,
  email: z.union([z.email("Periksa alamat email."), z.literal("")]),
  bio: z.string().trim().max(3000, "Maksimal 3.000 karakter."),
})

export const personSchema = z.object({
  id,
  ...profileFields.shape,
  birthOrder: z.string().regex(/^(?:[1-9]\d{0,2})?$/, "Isi angka 1 sampai 999.").default(""),
  lineage: z.enum(["auto", "manual", "none"]).default("auto"),
  fatherName: short.default(""),
  deceased: z.boolean(),
  death: date,
  burial: short,
  photo: z.union([z.literal(""), z.uuid()]),
  position: z.object({ x: z.number().min(-1e7).max(1e7), y: z.number().min(-1e7).max(1e7) }).optional(),
}).refine(p => p.lineage !== "manual" || !!p.fatherName, {
  path: ["fatherName"], message: "Isi nama ayah atau pilih tanpa bin/binti.",
}).refine(p => !p.death || p.deceased && (!p.birth || p.birth <= p.death.slice(0, 4)), {
  path: ["death"], message: "Tanggal wafat tidak boleh mendahului kelahiran.",
})

// Hasil perhitungan server hanya untuk tampilan, tidak ikut disimpan.
export type Person = z.infer<typeof personSchema> & { age?: number | null; cohort?: number }
export const blank: Person = {
  id: "", name: "", nickname: "", gender: "", birth: "",
  birthOrder: "", lineage: "auto", fatherName: "",
  deceased: false, death: "", burial: "", city: "", work: "", education: "",
  phone: "", email: "", bio: "", photo: "",
}
export const relationSchema = z.object({
  from: id, to: id,
  type: z.enum(["partner", "former", "birth", "adopt", "step", "sibling"]),
})
export type Relation = z.infer<typeof relationSchema>
export const isParent = (r: Relation) => ["birth", "adopt", "step"].includes(r.type)
export const isPair = (r: Relation) => r.type === "partner" || r.type === "former"

export const treeSchema = z.object({
  title: short.min(1, "Isi nama keluarga."),
  people: z.array(personSchema).max(5000),
  relations: z.array(relationSchema).max(20000),
}).superRefine(({ people, relations }, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message })
  const keys = new Set<string>()
  const children = new Map(people.map(p => [p.id, new Set<string>()]))
  const parents = new Map<string, number>()
  if (children.size !== people.length) return fail("ID anggota ganda.")
  for (const r of relations) {
    if (r.from === r.to || !children.has(r.from) || !children.has(r.to)) {
      return fail("Pilih dua anggota yang berbeda.")
    }
    const key = [r.from, r.to].sort().join(":")
    if (keys.has(key)) return fail("Dua anggota ini sudah terhubung. Lepas hubungan lama lebih dulu.")
    keys.add(key)
    if (isParent(r)) children.get(r.from)?.add(r.to)
    if (r.type === "birth") {
      const count = (parents.get(r.to) ?? 0) + 1
      if (count > 2) return fail("Anggota ini sudah memiliki dua orang tua kandung.")
      parents.set(r.to, count)
    }
  }
  const done = new Set<string>()
  const visiting = new Set<string>()
  function cycle(key: string): boolean {
    if (visiting.has(key)) return true
    if (done.has(key)) return false
    visiting.add(key)
    for (const child of children.get(key) ?? []) if (cycle(child)) return true
    visiting.delete(key)
    done.add(key)
    return false
  }
  if (people.some(p => cycle(p.id))) fail("Anggota tidak bisa menjadi leluhur dari dirinya sendiri.")
})
export type Tree = Omit<z.infer<typeof treeSchema>, "people"> & { people: Person[] }
// Hanya untuk pembacaan data lama dan pemulihan cadangan. Skema akhir
// membuang kolom yang sudah dihapus sebelum data dipakai atau disimpan.
export const storedTreeSchema = z.looseObject({
  people: z.array(z.looseObject({ birth: date.transform(value => value.slice(0, 4)) })).max(5000),
}).pipe(treeSchema)
export const updateSchema = z.object({
  id: familyId, revision: z.int().nonnegative(), tree: treeSchema, summary: short.min(1),
})
export type Update = z.infer<typeof updateSchema>
export type Snapshot = { tree: Tree; revision: number; asOfYear?: number }

export const profileUpdateSchema = z.strictObject({
  personId: id,
  revision: updateSchema.shape.revision,
  fields: z.strictObject(profileFields.shape),
  removePhoto: z.boolean(),
})
export type ProfileUpdate = z.infer<typeof profileUpdateSchema>
