import { isParent, type Person, type Relation, type Tree } from "../data/family-validation"

type Edge = { to: string; step: string }
type Path = { people: Person[]; steps: string; parents: Map<string, string[]> }

// u/d = naik/turun satu generasi, s = saudara langsung, p = pasangan.
// Relasi khusus tidak boleh dihitung sebagai garis darah.
function step(r: Relation, up: boolean) {
  if (isParent(r)) {
    if (r.type === "birth") return up ? "u" : "d"
    if (r.type === "adopt") return up ? "A" : "a"
    return up ? "T" : "t"
  }
  return r.type === "sibling" ? "s" : r.type === "former" ? "f" : "p"
}

function ancestors(start: string, parents: Map<string, string[]>) {
  const found = new Map([[start, { child: "", distance: 0 }]])
  for (const [id, node] of found) {
    for (const parent of parents.get(id) ?? []) {
      if (!found.has(parent)) found.set(parent, { child: id, distance: node.distance + 1 })
    }
  }
  return found
}

function descend(found: ReturnType<typeof ancestors>, id: string) {
  const ids: string[] = []
  while (id) {
    ids.push(id)
    id = found.get(id)!.child
  }
  return ids
}

export function findPath(tree: Tree, from: string, to: string): Path | null {
  const people = new Map(tree.people.map(p => [p.id, p]))
  if (from === to || !people.has(from) || !people.has(to)) return null
  const links = new Map(tree.people.map(p => [p.id, new Array<Edge>()]))
  const parents = new Map(tree.people.map(p => [p.id, new Array<string>()]))
  for (const r of tree.relations) {
    links.get(r.from)!.push({ to: r.to, step: step(r, false) })
    links.get(r.to)!.push({ to: r.from, step: step(r, true) })
    if (r.type === "birth") parents.get(r.to)!.push(r.from)
  }
  const result = (ids: string[], steps: string) => ({ people: ids.map(id => people.get(id)!), steps, parents })
  const direct = links.get(from)!.find(edge => edge.to === to)
  if (direct) return result([from, to], direct.step)

  // Ambil leluhur bersama terdekat sebelum mempertimbangkan jalan pintas lewat pasangan.
  const a = ancestors(from, parents), b = ancestors(to, parents)
  let closest = "", distance = Infinity
  for (const [id, left] of a) {
    const right = b.get(id)
    if (right && left.distance + right.distance < distance) {
      closest = id
      distance = left.distance + right.distance
    }
  }
  if (closest) {
    const up = descend(a, closest).reverse(), down = descend(b, closest).slice(1)
    return result([...up, ...down], "u".repeat(up.length - 1) + "d".repeat(down.length))
  }

  const via = new Map<string, { id: string; step: string }>()
  const queue = [from]
  for (const id of queue) {
    if (via.has(to)) break
    for (const edge of links.get(id)!) {
      if (edge.to === from || via.has(edge.to)) continue
      via.set(edge.to, { id, step: edge.step })
      queue.push(edge.to)
    }
  }
  if (!via.has(to)) return null
  const ids = [to], steps: string[] = []
  for (let id = to; id !== from;) {
    const prev = via.get(id)!
    ids.push(prev.id)
    steps.push(prev.step)
    id = prev.id
  }
  return result(ids.reverse(), steps.reverse().join(""))
}

function byGender(p: Person, male: string, female: string, fallback: string) {
  return p.gender === "M" ? male : p.gender === "F" ? female : fallback
}

function seniority(a: Person, b: Person) {
  const precision = Math.min(a.birth.length, b.birth.length)
  const first = a.birth.slice(0, precision), second = b.birth.slice(0, precision)
  return first === second ? "" : second < first ? "Kakak" : "Adik"
}

export function familySalutation({ people, steps }: Path) {
  const recipient = people.at(-1)!
  const name = recipient.nickname || recipient.name
  function named(title: string) {
    return /^(uwa|uwak|om|tante|kak|kakak|dek|adik|mas|mbak|pak|bu|bapak|ibu|ayah|mamah?|papah?|nenek|kakek|eyang|aa|teh|teteh)\b/i.test(name)
      ? name : `${title} ${name}`
  }
  if (["u", "A", "T", "pu"].includes(steps)) return byGender(recipient, "Ayah", "Ibu", "")
  if (steps === "uu") return byGender(recipient, "Kakek", "Nenek", "Eyang")
  if (steps === "uuu") return "Buyut"
  if (["d", "a", "t"].includes(steps)) return "Nak"
  if (steps === "dd") return "Cucuku"

  // Urutan usia mengikuti saudara orang tua, termasuk saat menyapa pasangannya.
  if (/^u(ud|s)p?$/.test(steps)) {
    const relative = steps.endsWith("p") ? people.at(-2)! : recipient
    const rank = seniority(people[1], relative)
    if (rank === "Kakak") return named("Uwa")
    if (rank === "Adik" && recipient.gender) return named(byGender(recipient, "Om", "Tante", ""))
    return ""
  }
  const normalized = steps.replace("s", "ud")
  if (["pud", "udp"].includes(normalized)) {
    const rank = steps.startsWith("p") ? seniority(people[1], recipient) : seniority(people[0], people.at(-2)!)
    return rank ? named(rank === "Kakak" ? "Kak" : "Dek") : ""
  }
  const rank = seniority(people[0], recipient)
  if (["udd", "uuddd"].includes(normalized)) return rank === "Adik" ? named("Dek") : ""
  if (["ut", "Td", "ua", "Ad", "Aa"].includes(steps) ||
    (/^u+d+$/.test(normalized) && normalized.indexOf("d") * 2 === normalized.length)) {
    return rank ? named(rank === "Kakak" ? "Kak" : "Dek") : ""
  }
  return ""
}

function sibling(a: Person, b: Person, { parents, people }: Path) {
  const left = parents.get(a.id)!, right = parents.get(b.id)!
  const shared = left.filter(id => right.includes(id))
  const title = seniority(a, b) || "Saudara"
  if (shared.length === 2) return `${title} kandung`
  if (shared.length === 1 && left.length === 2 && right.length === 2) {
    const parent = people.find(p => p.id === shared[0])
    if (parent?.gender) return `${title} ${parent.gender === "M" ? "seayah" : "seibu"}`
  }
  return title
}

function upName(n: number, person: Person) {
  if (n === 1) return byGender(person, "Ayah", "Ibu", "Orang tua")
  if (n === 2) return byGender(person, "Kakek", "Nenek", "Kakek / nenek")
  if (n === 3) return byGender(person, "Kakek buyut", "Nenek buyut", "Buyut")
  return n === 4 ? "Orang tua buyut" : `Leluhur ${n} generasi di atas`
}

function downName(n: number) {
  return ["", "Anak", "Cucu", "Cicit", "Piut"][n] ?? `Keturunan generasi ke-${n} dari`
}

function blood(steps: string, people: Person[], path: Path) {
  const end = people.at(-1)!
  const normalized = steps.replace("s", "ud")
  const up = normalized.lastIndexOf("u") + 1, down = normalized.length - up
  if (!down) return upName(up, end)
  if (!up) return downName(down)
  if (up === 1 && down === 1) return sibling(people[0], end, path)
  if (up === 1) return down === 2 ? "Keponakan" : `${downName(down - 1)} saudara`
  if (up === 2 && down === 1) return byGender(end, "Paman", "Bibi", "Paman / bibi")
  const delta = up - down
  const cousin = Math.min(up, down) === 2 ? "Sepupu" : `Sepupu tingkat ${Math.min(up, down) - 1}`
  if (delta > 0) {
    const ancestor = upName(delta, people[delta]).toLowerCase()
    return `${down === 1 ? "Saudara" : cousin} ${ancestor}`
  }
  if (delta < 0) return `${downName(-delta)} ${cousin.toLowerCase()}`
  return cousin
}

export function describePath(path: Path): string {
  const { people, steps } = path
  const end = people.at(-1)!
  const parent = upName(1, end)
  const direct: Record<string, string> = {
    A: `${parent} angkat`, T: `${parent} tiri`, a: "Anak angkat", t: "Anak tiri",
    p: byGender(end, "Suami", "Istri", "Pasangan"), f: "Mantan pasangan",
    pu: "Mertua", dp: "Menantu", dpu: "Besan", pudp: "Biras", psp: "Biras",
    ut: "Saudara tiri", Td: "Saudara tiri", ua: "Saudara angkat", Ad: "Saudara angkat", Aa: "Saudara angkat",
    du: "Orang tua lain dari anak",
  }
  if (direct[steps]) return direct[steps]
  if (["pud", "ps", "udp", "sp"].includes(steps)) {
    const age = steps.startsWith("p") ? seniority(people[1], end) : seniority(people[0], people.at(-2)!)
    return age ? `${age} ipar` : "Ipar"
  }
  if (/^u*s?d*$/.test(steps)) return blood(steps, people, path)
  if (steps.startsWith("p")) {
    const relative = describePath({ ...path, steps: steps.slice(1), people: people.slice(1) })
    return `${relative} pasangan`
  }
  if (steps.endsWith("p") && /^u*s?d+p$/.test(steps)) {
    const relative = blood(steps.slice(0, -1), people.slice(0, -1), path)
    if (["Paman", "Bibi", "Paman / bibi"].includes(relative))
      return byGender(end, "Paman", "Bibi", "Paman / bibi") + " karena pernikahan"
    return `Pasangan ${relative.toLowerCase()}`
  }
  // Sebutkan setiap langkah jika tidak ada sebutan tunggal yang pasti.
  const parts = [...steps].map((s, i) => describePath({ ...path, steps: s, people: people.slice(i, i + 2) }))
  return [parts.pop(), ...parts.reverse().map(p => p.toLowerCase())].join(" dari ")
}
