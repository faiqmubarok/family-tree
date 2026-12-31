import type { Person, Tree } from "../data/family-validation"

export function shortName(p: Person) {
  if (!p.deceased || !p.gender || /^(?:almh?\.?|almarhum(?:ah)?)\s/i.test(p.name)) return p.name
  return `${p.gender === "M" ? "Alm." : "Almh."} ${p.name}`
}

export function memorialName(tree: Tree, p: Person) {
  const name = shortName(p)
  if (!p.deceased || !p.gender || p.lineage === "none" || /\b(?:bin|binti)\b/i.test(p.name)) return name
  const parents = tree.relations.filter(r => r.type === "birth" && r.to === p.id).map(r => r.from)
  const fathers = tree.people.filter(a => parents.includes(a.id) && a.gender === "M")
  const raw = p.lineage === "manual" ? p.fatherName : fathers.length === 1 ? fathers[0].name : ""
  const father = raw.trim().replace(/^(?:alm\.?|almarhum|bin|binti)\s+/i, "")
  return father ? `${name} ${p.gender === "M" ? "bin" : "binti"} ${father}` : name
}

export function compareBirth(a: Person, b: Person) {
  const n = Math.min(a.birth.length, b.birth.length)
  return a.birth.slice(0, n).localeCompare(b.birth.slice(0, n))
}

type Rank = { group: string; sortGroup: string; order: number; warning: string }

export function birthRanks(tree: Tree) {
  const parents = new Map<string, string[]>()
  for (const r of tree.relations) if (r.type === "birth") {
    const ids = parents.get(r.to) ?? []
    ids.push(r.from)
    parents.set(r.to, ids)
  }
  const ranks = new Map<string, Rank>()
  const groups = new Map<string, Person[]>()
  for (const p of tree.people) {
    const ids = parents.get(p.id)
    // Satu orang tua cukup untuk menata nomor manual, bukan untuk menyimpulkan urutan lahir.
    const sortGroup = ids?.sort().join(":") ?? ""
    const group = ids?.length === 2 ? sortGroup : ""
    ranks.set(p.id, { group, sortGroup, order: Number(p.birthOrder), warning: "" })
    if (!group) continue
    const children = groups.get(group) ?? []
    children.push(p)
    groups.set(group, children)
  }
  for (const siblings of groups.values()) {
    const manual = siblings.filter(p => p.birthOrder)
    const reserved = new Set(manual.map(p => Number(p.birthOrder)))
    for (const p of manual) {
      const rank = ranks.get(p.id)!
      if (manual.some(s => s !== p && s.birthOrder === p.birthOrder))
        rank.warning = "Nomor ini juga dipakai saudara kandung lain."
      else if (siblings.filter(s => compareBirth(s, p) < 0).length >= rank.order ||
        manual.some(s => compareBirth(s, p) * (Number(s.birthOrder) - rank.order) < 0))
        rank.warning = "Urutan ini berbeda dari tanggal lahir yang tercatat."
    }
    // Jangan isi celah dengan tebakan saat tanggal sama atau tidak lengkap.
    const automatic = siblings.filter(p => !p.birthOrder)
    const sorted = automatic.sort((a, b) => a.birth.localeCompare(b.birth))
    if (manual.some(p => ranks.get(p.id)!.warning) || sorted.some(p => !p.birth)) continue
    const partialYears = new Set(sorted.filter(p => p.birth.length === 4).map(p => p.birth))
    let next = 1
    for (const [i, p] of sorted.entries()) {
      while (reserved.has(next)) next++
      const order = next++
      if (p.birth.length > 4 && partialYears.has(p.birth.slice(0, 4))) continue
      if ((i && !compareBirth(p, sorted[i - 1])) || (sorted[i + 1] && !compareBirth(p, sorted[i + 1]))) continue
      if (manual.some(s => (order - Number(s.birthOrder)) * compareBirth(p, s) < 0)) continue
      ranks.get(p.id)!.order = order
    }
  }
  return ranks
}

// Urutkan dalam slot pasangan yang sama, tanpa menggeser kelompok lain.
export function sortChildren<T>(items: T[], child: (item: T) => string, ranks: Map<string, Rank>) {
  const groups = new Map<string, number[]>()
  items.forEach((item, index) => {
    const group = ranks.get(child(item))?.sortGroup
    if (!group) return
    const slots = groups.get(group) ?? []
    slots.push(index)
    groups.set(group, slots)
  })
  for (const slots of groups.values()) {
    const order = (item: T) => ranks.get(child(item))!.order || Number.MAX_SAFE_INTEGER
    const sorted = slots.map(i => items[i]).sort((a, b) => order(a) - order(b))
    slots.forEach((slot, i) => { items[slot] = sorted[i] })
  }
  return items
}
