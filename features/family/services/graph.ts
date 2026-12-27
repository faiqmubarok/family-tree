import { isPair, isParent, type Person, type Relation, type Tree } from "../data/family-validation"

export const other = (r: Relation, id: string) => r.from === id ? r.to : r.from
export function label(r: Relation, relative: Person) {
  if (r.type === "sibling") return "Saudara"
  if (isPair(r)) return r.type === "former" ? "Mantan pasangan" : "Pasangan"
  const parent = relative.gender === "M" ? "Ayah" : relative.gender === "F" ? "Ibu" : "Orang tua"
  return (relative.id === r.from ? parent : "Anak") + (r.type === "adopt" ? " angkat" : r.type === "step" ? " tiri" : "")
}

export function connection(tree: Tree, from: string, to: string) {
  const links = new Map(tree.people.map(p => [p.id, new Array<Relation>()]))
  for (const r of tree.relations) {
    links.get(r.from)?.push(r)
    links.get(r.to)?.push(r)
  }
  const via = new Map<string, Relation>()
  const queue = [from]
  for (const id of queue) {
    if (id === to) break
    for (const r of links.get(id) ?? []) {
      const adjacent = other(r, id)
      if (adjacent === from || via.has(adjacent)) continue
      via.set(adjacent, r)
      queue.push(adjacent)
    }
  }
  if (!via.has(to)) return null
  const ids = [to]
  const steps: string[] = []
  let id = to
  while (id !== from) {
    const r = via.get(id)!
    steps.unshift(isParent(r) ? (id === r.from ? "u" : "d") : r.type === "sibling" ? "s" : "p")
    id = other(r, id)
    ids.unshift(id)
  }
  const kin: Record<string, string> = {
    u: "Orang tua", d: "Anak", p: "Pasangan", uu: "Kakek / nenek", dd: "Cucu",
    s: "Saudara", ud: "Saudara", uud: "Paman / bibi", udd: "Keponakan",
    uudd: "Sepupu", sd: "Keponakan", usd: "Sepupu", us: "Paman / bibi",
    pu: "Mertua", dp: "Menantu", uuu: "Buyut",
  }
  const last = via.get(to)!
  const special = ids.slice(1).some(key => ["step", "adopt", "former"].includes(via.get(key)!.type))
  const title = steps.length === 1 ? label(last, tree.people.find(p => p.id === to)!)
    : special ? "Jalur keluarga" : kin[steps.join("")] ?? "Keluarga besar"
  return { ids, title }
}

export type LinkChoice = "child" | "parent" | "partner" | "former" | "sibling"
export function linkPerson(tree: Tree, person: Person, anchor: string, choice: LinkChoice,
  kind: "birth" | "step" | "adopt", second: string) {
  const people = tree.people.some(p => p.id === person.id)
    ? tree.people.map(p => p.id === person.id ? person : p) : [...tree.people, person]
  const relations = [...tree.relations]
  if (anchor) {
    const id = person.id
    if (choice === "child") {
      relations.push({ from: anchor, to: id, type: kind })
      if (second) relations.push({ from: second, to: id, type: kind })
    } else if (choice === "parent") relations.push({ from: id, to: anchor, type: kind })
    else if (choice === "sibling") {
      const parents = relations.filter(r => r.to === anchor && r.type === "birth")
      if (!parents.length) relations.push({ from: anchor, to: id, type: "sibling" })
      for (const parent of parents) {
        if (!relations.some(r => r.from === parent.from && r.to === id))
          relations.push({ ...parent, to: id })
      }
    } else relations.push({ from: anchor, to: id, type: choice })
  }
  return { ...tree, people, relations }
}

export function matches(person: Person, text: string) {
  return `${person.name} ${person.nickname} ${person.city} ${person.birth}`.toLowerCase().includes(text.trim().toLowerCase())
}

export function years(person: Person) {
  const start = person.birth.slice(0, 4)
  if (!person.deceased) return start
  return `${start || "?"} – ${person.death.slice(0, 4) || "Wafat"}`
}
