import type { Person, Tree } from "../data/family-validation"
import type { BranchIndex } from "./branches"
import type { Plan } from "./layout"
import { matches } from "./graph"

const collator = new Intl.Collator("id", { sensitivity: "base", numeric: true })
const ageGroups = [
  { label: "0–12 tahun", max: 12 }, { label: "13–17 tahun", max: 17 },
  { label: "18–30 tahun", max: 30 }, { label: "31–45 tahun", max: 45 },
  { label: "46–60 tahun", max: 60 }, { label: "61+ tahun", max: Infinity },
]

export function completeness(tree: Tree) {
  const connected = new Set(tree.relations.flatMap(r => [r.from, r.to]))
  const living = tree.people.filter(p => !p.deceased)
  const deceased = tree.people.filter(p => p.deceased)
  function category(value: string, title: string, label: string, people: Person[], complete: (p: Person) => boolean) {
    const missing = new Set(people.filter(p => !complete(p)).map(p => p.id))
    return { value, title, label, missing, total: people.length, filled: people.length - missing.size }
  }
  return [
    category("photo", "Foto profil", "Tanpa foto", tree.people, p => !!p.photo),
    category("birth", "Tanggal lahir", "Tanggal lahir belum lengkap", tree.people, p => p.birth.length === 10),
    category("gender", "Jenis kelamin", "Jenis kelamin belum diisi", tree.people, p => !!p.gender),
    category("city", "Domisili anggota yang masih hidup", "Tanpa domisili", living, p => !!p.city),
    category("relations", "Hubungan keluarga", "Belum terhubung", tree.people, p => connected.has(p.id)),
    category("death", "Tanggal wafat", "Tanggal wafat belum lengkap", deceased, p => p.death.length === 10),
  ]
}

export const emptyFilters = { gender: "", status: "", generation: "", age: "", city: "", branch: "", missing: "" }
export type Filters = typeof emptyFilters
export const sortOptions = [
  { value: "az", label: "Nama A–Z" }, { value: "za", label: "Nama Z–A" },
  { value: "young", label: "Termuda" }, { value: "old", label: "Tertua" },
]

function ageOf(person: Person, today: string) {
  const end = person.deceased ? person.death : today
  if (!person.birth || !end) return null
  const beforeBirthday = end.length === 10 && person.birth.length === 10 && end.slice(5) < person.birth.slice(5)
  return Number(end.slice(0, 4)) - Number(person.birth.slice(0, 4)) - Number(beforeBirthday)
}

export function directoryIndex(tree: Tree, plan: Plan, branches: BranchIndex, today: string, admin: boolean) {
  const cities = new Map<string, string>()
  const rows = tree.people.map(person => {
    const city = person.city.trim().toLowerCase()
    if (city) cities.set(city, person.city)
    const age = ageOf(person, today)
    const group = age === null ? "" : ageGroups.find(g => age <= g.max)?.label
    const generation = String(plan.groups.get(person.id)!.depth + 1)
    return { person, city, age, group, generation }
  })
  const missing = admin ? completeness(tree) : []
  const byLabel = (a: { label: string }, b: { label: string }) => collator.compare(a.label, b.label)
  const levels = Math.max(0, ...plan.units.map(u => u.depth + 1))
  const options = {
    gender: [{ value: "M", label: "Laki-laki" }, { value: "F", label: "Perempuan" }],
    status: [{ value: "living", label: "Masih hidup" }, { value: "deceased", label: "Sudah wafat" }],
    generation: Array.from({ length: levels }, (_, i) => ({ value: String(i + 1), label: `Generasi ${i + 1}` })),
    age: ageGroups.map(({ label }) => ({ value: label, label })),
    city: Array.from(cities, ([value, label]) => ({ value, label })).sort(byLabel),
    branch: [...branches.choices.values()].map(({ id, label }) => ({ value: id, label })).sort(byLabel),
    missing,
  }
  function select(filters: Filters, term: string, sort: string) {
    const branch = branches.choices.get(filters.branch)
    const members = branch && branches.members(branch)
    const incomplete = missing.find(item => item.value === filters.missing)?.missing
    const result = rows.filter(({ person, city, group, generation }) =>
      (!term || matches(person, term)) &&
      (!filters.gender || filters.gender === person.gender) &&
      (!filters.status || person.deceased === (filters.status === "deceased")) &&
      (!filters.generation || generation === filters.generation) &&
      (!filters.age || group === filters.age) &&
      (!filters.city || city === filters.city) &&
      (!members || members.has(person.id)) &&
      (!incomplete || incomplete.has(person.id)))
    return result.sort((a, b) => {
      if (sort === "young" || sort === "old") {
        if (a.age === null || b.age === null) {
          if (a.age === b.age) return collator.compare(a.person.name, b.person.name)
          return a.age === null ? 1 : -1
        }
        if (a.age !== b.age) return sort === "young" ? a.age - b.age : b.age - a.age
        if (a.person.deceased !== b.person.deceased) return a.person.deceased ? 1 : -1
        if (!a.person.deceased && a.person.birth !== b.person.birth)
          return (sort === "young" ? -1 : 1) * a.person.birth.localeCompare(b.person.birth)
      }
      return (sort === "za" ? -1 : 1) * collator.compare(a.person.name, b.person.name)
    })
  }
  return { options, select }
}
