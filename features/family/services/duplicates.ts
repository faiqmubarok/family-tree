import { isParent, type Person, type Tree } from "../data/family-validation"
import { mobileNumber } from "./contact"

function normalize(name: string) {
  return name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim()
}

// Terima inisial atau satu huruf yang tertukar, berbeda, atau terlewat.
function similarWord(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length > b.length) return similarWord(b, a)
  if (a.length === 1) return b.startsWith(a)
  if (a.length < 4 || b.length - a.length > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1)
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && b[i] === a[i + 1] && a.slice(i + 2) === b.slice(i + 2))
}

export type Candidate = { person: Person; exact: boolean; parents: Person[] }

export function nameCandidates(tree: Tree, name: string): Candidate[] {
  const full = normalize(name)
  if (!full) return []
  const words = full.split(" ")
  const candidates = []
  for (const person of tree.people) {
    const existing = normalize(person.name)
    const exact = existing === full
    if (!exact) {
      const parts = existing.split(" ")
      if (full.length < 5 || parts.length !== words.length ||
        !words.some((word, i) => Math.min(word.length, parts[i].length) >= 3) ||
        !words.every((word, i) => similarWord(word, parts[i]))) continue
    }
    candidates.push({ person, exact })
  }
  if (!candidates.length) return []
  const people = new Map(tree.people.map(p => [p.id, p]))
  const parents = new Map<string, Person[]>()
  for (const r of tree.relations) {
    if (isParent(r)) parents.set(r.to, [...parents.get(r.to) ?? [], people.get(r.from)!])
  }
  return candidates.sort((a, b) => Number(b.exact) - Number(a.exact))
    .map(item => ({ ...item, parents: parents.get(item.person.id) ?? [] }))
}

export function likelyDuplicates(candidates: Candidate[], input: Person, proposed: Tree) {
  const parents = proposed.relations.filter(r => isParent(r) && r.to === input.id).map(r => r.from)
  const phone = mobileNumber(input.phone)
  return candidates.flatMap(candidate => {
    const { person, exact } = candidate
    const birth = input.birth.length === 10 && input.birth === person.birth
    const parent = parents.length > 0 && parents.every(id => candidate.parents.some(p => p.id === id))
    const number = !!phone && phone === mobileNumber(person.phone)
    const conflictingBirth = input.birth && person.birth &&
      !input.birth.startsWith(person.birth) && !person.birth.startsWith(input.birth)
    if (conflictingBirth || !(exact ? birth || parent || number : birth && parent)) return []
    const reasons = [exact ? "Nama sama" : "Nama mirip"]
    if (birth) reasons.push("tanggal lahir sama")
    if (parent) reasons.push("orang tua sama")
    if (number) reasons.push("nomor HP sama")
    return [{ ...candidate, reasons }]
  })
}
