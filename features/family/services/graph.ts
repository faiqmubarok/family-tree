import { isPair, type Person, type Relation, type Tree } from "../data/family-validation"
import { describePath, salutations, findPath } from "./kinship"

export const other = (r: Relation, id: string) => r.from === id ? r.to : r.from
export function label(r: Relation, relative: Person) {
  if (r.type === "sibling") return "Saudara"
  if (isPair(r)) return r.type === "former" ? "Mantan pasangan" : "Pasangan"
  const parent = relative.gender === "M" ? "Ayah" : relative.gender === "F" ? "Ibu" : "Orang tua"
  return (relative.id === r.from ? parent : "Anak") + (r.type === "adopt" ? " angkat" : r.type === "step" ? " tiri" : "")
}

export function explainConnection(tree: Tree, from: string, to: string) {
  const path = findPath(tree, from, to)
  if (!path) return null
  const { people, steps } = path
  const title = describePath(path)
  const side = /^u[us]/.test(steps) && !/ (ayah|ibu)$/.test(title) ? people[1].gender : ""
  const origin = side === "M" ? " dari pihak ayah" : side === "F" ? " dari pihak ibu" : ""
  const description = `${people.at(-1)!.name} adalah ${title.toLowerCase()} ${people[0].name}${origin}.`
  const pivot = steps.indexOf("d")
  let detail = ""
  if (steps === "uudd" || steps === "usd") detail = `${people[1].name} dan ${people.at(-2)!.name} bersaudara.`
  else if (/^u+d+$/.test(steps) && pivot > 1 && steps.length - pivot > 1) detail = `Leluhur bersama: ${people[pivot].name}.`
  else if (title === "Biras") detail = "Pasangan mereka bersaudara."
  else if (title === "Besan") detail = "Anak mereka merupakan pasangan."
  else if (title.endsWith("ipar")) detail = steps.startsWith("p")
    ? `Saudara dari ${people[1].name}, pasangan ${people[0].name}.`
    : `Pasangan dari ${people.at(-2)!.name}, saudara ${people[0].name}.`
  const options = salutations(path)
  return { title, description, origin, detail, ids: people.map(p => p.id), options }
}

export function connection(tree: Tree, from: string, to: string) {
  const result = explainConnection(tree, from, to)
  return result && { ids: result.ids, title: result.title }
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
