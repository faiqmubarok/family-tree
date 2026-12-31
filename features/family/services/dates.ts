import { todayISO, type Person, type Tree } from "../data/family-validation"

const complete = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })

export function displayDate(value: string) {
  if (value.length !== 10) return value
  return complete.format(new Date(value))
}

export function estimatedAge(person: Person, year: number) {
  const end = person.deceased ? Number(person.death.slice(0, 4)) : year
  return person.birth && end ? end - Number(person.birth) : null
}

export function ageLabel(person: Person) {
  const age = person.age === undefined ? estimatedAge(person, Number(todayISO().slice(0, 4))) : person.age
  if (age === null) return person.deceased ? "Wafat" : ""
  const label = age === 0 ? "<1 tahun" : `${age} tahun`
  return person.deceased ? `Wafat · ${label}` : label
}

// Tab yang tetap terbuka saat tahun berganti tidak perlu memuat ulang draf.
export function agesForYear(tree: Tree, asOfYear: number | undefined, year: number): Tree {
  if (!asOfYear || year === asOfYear) return tree
  return { ...tree, people: tree.people.map(p =>
    p.deceased || p.age == null ? p : { ...p, age: p.age + year - asOfYear }) }
}
