import type { Relation, Tree } from "../../data/family-validation"
import { arrange, type Branch } from "../layout"
import { layout, type Layout, type Options, type Snapshot } from "./layout"

export type Sheet = { title: string; layout: Layout; reference?: string; index?: string[] }
export const paper = {
  A4: { width: 841.89, height: 595.28 },
  A3: { width: 1190.55, height: 841.89 },
}

export function safeSize(size: Layout, scale: number, mobile: boolean) {
  const width = size.width * scale, height = size.height * scale
  return Math.max(width, height) <= (mobile ? 8192 : 16384) && width * height <= (mobile ? 12_000_000 : 32_000_000)
}

// Kelompokkan unit berurutan dan sertakan kembali orang tua saat pindah halaman.
function split(tree: Tree, fits: (page: Layout) => boolean) {
  const plan = arrange(tree)
  const people = new Map(tree.people.map(p => [p.id, p]))
  const outgoing = new Map<string, Relation[]>()
  for (const r of tree.relations) {
    const list = outgoing.get(r.from) ?? []
    list.push(r)
    outgoing.set(r.from, list)
  }
  const relations = (ids: Set<string>) => [...ids].flatMap(id => outgoing.get(id)?.filter(r => ids.has(r.to)) ?? [])
  const covered = new Set<Relation>()
  const pages: Sheet[] = []
  let group = new Set<string>()
  let current: Layout | undefined
  function flush() {
    if (!current) return
    const roots = current.nodes.filter(n => n.y === 48)
    const first = roots[0]
    const partner = roots.find(n => n !== first && plan.groups.get(n.id) === plan.groups.get(first.id))
    const title = partner ? `${first.name} & ${partner.name}` : first.name
    pages.push({ title: `Cabang ${title}`, layout: current })
    for (const relation of relations(group)) covered.add(relation)
    current = undefined
    group = new Set()
  }
  function arrangeGroup(ids: Set<string>) {
    return layout({ title: tree.title, people: [...ids].map(id => people.get(id)!), relations: relations(ids) })
  }
  function add(ids: string[]) {
    const next = new Set([...group, ...ids])
    if (next.size === group.size) return true
    const candidate = arrangeGroup(next)
    if (!fits(candidate)) return false
    current = candidate
    group = next
    return true
  }
  function visit(unit: Branch, parent?: Branch) {
    const together = [...(parent?.members ?? []), ...unit.members]
    // Pindahkan satu keluarga utuh bila masih muat di halaman baru.
    if (parent && current && unit.children.length) {
      const family = [...together, ...unit.children.flatMap(child => child.members)]
      if (fits(arrangeGroup(new Set(family))) && !fits(arrangeGroup(new Set([...group, ...family])))) flush()
    }
    if (!add(together)) {
      flush()
      if (!add(together) && !add(unit.members)) {
        for (const id of unit.members) {
          if (!add([id])) { flush(); add([id]) }
        }
      }
    }
    for (const child of unit.children) visit(child, unit)
  }
  const children = new Set(plan.units.flatMap(u => u.children))
  for (const unit of plan.units) if (!children.has(unit)) visit(unit)
  flush()
  // Hubungan lintas cabang atau unit pasangan yang melebihi lebar kertas.
  for (const r of tree.relations) {
    if (covered.has(r)) continue
    if (!add([r.from, r.to])) { flush(); add([r.from, r.to]) }
  }
  flush()
  const all = new Set(pages.flatMap(page => page.layout.nodes.map(n => n.id)))
  if (all.size !== tree.people.length || covered.size !== tree.relations.length)
    throw new Error("Ada hubungan yang belum muat. Gunakan PDF Digital.")
  return pages
}

function ranges(numbers: number[]) {
  const parts: string[] = []
  for (let i = 0; i < numbers.length; i++) {
    const start = numbers[i]
    while (numbers[i+1] === numbers[i] + 1) i++
    parts.push(start === numbers[i] ? `${start}` : `${start}–${numbers[i]}`)
  }
  return parts.join(", ")
}

export function paginate(data: Snapshot, options: Options, mobile: boolean): Sheet[] {
  const { tree, layout } = data
  const whole = { title: tree.title, layout }
  if (options.format === "pdf-digital") return [whole]
  const png = options.format === "png"
  const { width, height } = paper[options.paperSize]
  const fits = (size: Layout) => png ? safeSize(size, options.imageScale, mobile)
    : size.width * (10 / 16) <= width - 56 && size.height * (10 / 16) <= height - 112
  if (fits(layout)) return [whole]
  const details = split(tree, fits)
  const counts = new Map<string, number>()
  for (const page of details) {
    const number = (counts.get(page.title) ?? 0) + 1
    counts.set(page.title, number)
    if (number > 1) page.title += ` · Bagian ${number}`
  }
  const overview = { ...whole, title: `Gambaran keluarga · ${tree.title}`, reference: "Indeks cabang: hal. 2" }
  if (png) return [overview, ...details]
  if (details.length === 1) return details
  const perPage = Math.floor((height - 120) / 20)
  const first = 2 + Math.ceil(details.length / perPage)
  const locations = new Map<string, number[]>()
  details.forEach((page, i) => {
    for (const { id } of page.layout.nodes) {
      const refs = locations.get(id) ?? []
      refs.push(i + first)
      locations.set(id, refs)
    }
  })
  const index = details.map((page, i) => {
    const related = new Set(page.layout.nodes.flatMap(n => locations.get(n.id) ?? []))
    related.delete(i + first)
    const refs = ranges([...related].sort((a, b) => a - b))
    page.reference = refs ? `Cabang terkait: hal. ${refs}` : "Indeks cabang: hal. 2"
    const child = page.layout.nodes.find(n => n.y > 48)
    return `${i + first}.  ${page.title}${child ? ` / ${child.name}` : ""}  ·  ${page.layout.nodes.length} anggota`
  })
  const pages: Sheet[] = [overview]
  for (let i = 0; i < index.length; i += perPage) {
    pages.push({ title: "Indeks cabang", layout, index: index.slice(i, i + perPage) })
  }
  return [...pages, ...details]
}
