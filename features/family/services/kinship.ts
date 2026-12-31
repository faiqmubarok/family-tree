import { isParent, type Person, type Relation, type Tree } from "../data/family-validation"
import { birthRanks, compareBirth } from "./lineage"

type Edge = { to: string; step: string }
type Path = { people: Person[]; steps: string; parents: Map<string, string[]>; ranks: ReturnType<typeof birthRanks> }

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
  const result = (ids: string[], steps: string) => ({ people: ids.map(id => people.get(id)!), steps, parents, ranks: birthRanks(tree) })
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

function seniority(a: Person, b: Person, { ranks }: Path) {
  const x = ranks.get(a.id), y = ranks.get(b.id)
  const diff = x?.group && x.group === y?.group && x.order && y.order && x.order !== y.order
    ? x.order - y.order : compareBirth(a, b)
  return !diff ? "" : diff > 0 ? "Kakak" : "Adik"
}

export const languages = ["Sunda", "Jawa", "Indonesia"] as const
export type Language = typeof languages[number]

// Relasi saudara langsung mewakili satu langkah naik dan satu langkah turun.
function generations(steps: string) {
  const normalized = steps.replace("s", "ud")
  const up = normalized.lastIndexOf("u") + 1
  return { up, down: normalized.length - up }
}

function grandparentSibling(people: Person[], path: Path) {
  const grandparent = people[2]
  const rank = seniority(grandparent, people.at(-1)!, path)
  return { rank, title: `${rank || "Saudara"} ${upName(2, grandparent).toLowerCase()}` }
}

export function salutations(path: Path) {
  const recipient = path.people.at(-1)!
  const original = recipient.nickname || recipient.name
  const name = original.replace(/^(?:uwa|ua|uwak|om|tante|kak|kakak|dek|adik|mas|mbak|pak|bu|bapak|ibu|ayah|mamah?|papah?|nenek|kakek|eyang|mbah(?:\s*(?:de|lik|kakung|putri|buyut))?|aa|teh|teteh|akang|kang|pakdhe|pakde|budhe|bude|paklik|bulik|bibi|mamang|emang|mang|abah|aki|nini|uyut|buyut)\s+/i, "")
  function options(su: string, ja: string, id: string, named = false, note = "") {
    const list = (titles: string) => titles.split("|").filter(Boolean).map(t => named ? `${t} ${name}` : t)
    return { Sunda: list(su), Jawa: list(ja), Indonesia: list(id), note }
  }
  const neutral = () => ({ Sunda: [original], Jawa: [original], Indonesia: [original], note: "" })
  const male = recipient.gender === "M"
  // Untuk kerabat pasangan, gunakan sudut pandang pasangan. Untuk pasangan kerabat,
  // tentukan senioritas dari kerabat sedarah dan sapaan dari orang yang disapa.
  const viaPartner = path.steps.startsWith("p") && path.steps.length > 1
  const partnerOf = path.steps.endsWith("p") && path.steps.length > 1
  const start = viaPartner ? 1 : 0, end = partnerOf ? -1 : undefined
  const steps = path.steps.slice(start, end)
  const people = path.people.slice(start, end)
  const relative = people.at(-1)!
  if (partnerOf && /^u+$/.test(steps)) return null
  if (steps === "d" && partnerOf) return neutral()
  if (["u", "A", "T"].includes(steps) && recipient.gender)
    return male ? options("Bapa|Abah", "Bapak|Rama", "Ayah|Papa") : options("Ema|Ambu", "Ibu|Simbok", "Ibu|Mama")
  if (steps === "uu" && recipient.gender)
    return male ? options("Aki|Abah", "Mbah Kakung|Eyang Kakung", "Kakek") : options("Nini|Enin", "Mbah Putri|Eyang Putri", "Nenek")
  if (steps === "uuu") return options("Uyut", "Mbah Buyut", "Buyut")
  if (steps === "uuuu") return options("Bao", "Mbah Canggah", "Moyang")
  if (["d", "a", "t"].includes(steps)) return options("Nak", "Nak", "Nak")
  if (steps === "dd") return options("Incu", "Putu", "Cucuku")

  const specialSibling = ["ut", "Td", "ua", "Ad", "Aa"].includes(steps)
  if (!specialSibling && !/^u*s?d*$/.test(steps)) return null
  const { up, down } = generations(steps)
  const delta = up - down
  if (down && delta === 2) {
    const sibling = down === 1 ? grandparentSibling(people, path) : null
    const jawa = sibling?.rank === "Kakak" ? "Mbah De|Mbah" : sibling?.rank === "Adik" ? "Mbah Lik|Mbah" : "Mbah"
    return options(byGender(recipient, "Aki", "Nini", ""), jawa, byGender(recipient, "Kakek", "Nenek", "Mbah"), true)
  }
  if (down && delta === 3) return options("Uyut", "Mbah Buyut", "Buyut", true)
  if (down && delta === 4) return options("Bao", "Mbah Canggah", "Moyang", true)

  // Bandingkan saudara atau sepupu orang tua dengan orang tua, bukan dengan pengguna.
  if (down && delta === 1) {
    const rank = seniority(people[1], relative, path)
    const side = byGender(people[1], "ayah", "ibu", "orang tua")
    const note = !rank ? "Urutan usia belum diketahui." : down > 1 ? "" :
      `${partnerOf ? "Pasangan dari " : ""}${rank.toLowerCase()} ${side}${viaPartner ? " pasangan" : ""}`
    const general = byGender(recipient, "Om|Paman", "Tante|Bibi", "")
    if (rank === "Kakak") return options("Uwa|Ua", byGender(recipient, "Pakde|Pakdhe", "Bude|Budhe", ""), general, true, note)
    if (!recipient.gender) return neutral()
    if (!rank) return options("", "", general, true, note)
    return options(male ? "Mamang|Emang|Mang" : "Bibi|Bi", male ? "Paklik" : "Bulik", general, true, note)
  }
  if (specialSibling || (up && delta <= 0)) {
    const rank = seniority(people[0], relative, path)
    if (rank === "Adik") return options("Adi", "Dik", "Dek", true)
    if (delta < 0 && !specialSibling) return neutral()
    if (rank) return options(byGender(recipient, "Aa|Akang|Kang", "Teteh|Teh|Ceuceu", ""), byGender(recipient, "Mas|Kakang", "Mbak|Mbakyu", ""), "Kak", true)
    return neutral()
  }
  return null
}

function sibling(a: Person, b: Person, path: Path) {
  const { parents, people } = path
  const left = parents.get(a.id)!, right = parents.get(b.id)!
  const shared = left.filter(id => right.includes(id))
  const title = seniority(a, b, path) || "Saudara"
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
  const { up, down } = generations(steps)
  if (!down) return upName(up, end)
  if (!up) return downName(down)
  if (up === 1 && down === 1) return sibling(people[0], end, path)
  if (up === 1) return down === 2 ? "Keponakan" : `${downName(down - 1)} saudara`
  if (up === 2 && down === 1) return byGender(end, "Paman", "Bibi", "Paman / bibi")
  if (up === 3 && down === 1) return grandparentSibling(people, path).title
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
    const age = steps.startsWith("p") ? seniority(people[1], end, path) : seniority(people[0], people.at(-2)!, path)
    return age ? `${age} ipar` : "Ipar"
  }
  if (/^u*s?d*$/.test(steps)) return blood(steps, people, path)
  if (steps.startsWith("p")) {
    const relative = describePath({ ...path, steps: steps.slice(1), people: people.slice(1) })
    return `${relative} pasangan`
  }
  if (steps.endsWith("p") && /^u*(?:sd*|d+)p$/.test(steps)) {
    const relative = blood(steps.slice(0, -1), people.slice(0, -1), path)
    if (["Paman", "Bibi", "Paman / bibi"].includes(relative))
      return byGender(end, "Paman", "Bibi", "Paman / bibi") + " karena pernikahan"
    return `Pasangan ${relative.toLowerCase()}`
  }
  // Sebutkan setiap langkah jika tidak ada sebutan tunggal yang pasti.
  const parts = [...steps].map((s, i) => describePath({ ...path, steps: s, people: people.slice(i, i + 2) }))
  return [parts.pop(), ...parts.reverse().map(p => p.toLowerCase())].join(" dari ")
}
