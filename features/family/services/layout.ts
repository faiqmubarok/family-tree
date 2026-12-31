import { isParent, type Tree } from "../data/family-validation"
import { birthRanks, sortChildren } from "./lineage"

export const card = { width: 172, height: 154 }
const pairGap = 68
const row = 236
export type Point = { x: number; y: number }
export type Branch = {
  id: string; members: string[]; width: number; depth: number; children: Branch[]
}

// Pasangan tetap sejajar. Relasi biologis disimpan terpisah dari unit visual.
export function arrange(tree: Tree) {
  const groups = new Map<string, Branch>()
  for (const p of tree.people) groups.set(p.id, {
    id: p.id, members: [p.id], width: card.width, depth: 0, children: [],
  })
  for (const r of tree.relations) {
    if (isParent(r)) continue
    const a = groups.get(r.from)!, b = groups.get(r.to)!
    if (a === b) continue
    if (a.members[0] === r.from && a.members.length > 1) a.members.unshift(...b.members)
    else a.members.push(...b.members)
    a.width = a.members.length * (card.width + pairGap) - pairGap
    for (const member of b.members) groups.set(member, a)
  }
  const units = Array.from(new Set(groups.values()))
  const parent = new Map<Branch, Branch>()
  const children = new Map<Branch, string>()
  const ranks = birthRanks(tree)
  const sizes = new Map<string, number>()
  const priorities = new Map<string, number>()
  for (const p of tree.people) {
    const { order, sortGroup } = ranks.get(p.id)!
    if (!sortGroup) continue
    sizes.set(sortGroup, (sizes.get(sortGroup) ?? 0) + 1)
    if (order) priorities.set(sortGroup, p.birthOrder ? 0 : priorities.get(sortGroup) ?? 1)
  }
  // Dahulukan kelompok saudara bernomor daripada cabang mertua yang hanya berisi satu anak.
  const priority = (r: Tree["relations"][number]) => {
    if (r.type !== "birth") return 3
    const { sortGroup } = ranks.get(r.to)!
    return sizes.get(sortGroup)! > 1 ? priorities.get(sortGroup) ?? 2 : 2
  }
  let shared = false
  for (const r of tree.relations.filter(isParent).sort((a, b) => priority(a) - priority(b))) {
    const a = groups.get(r.from)!, b = groups.get(r.to)!
    if (a === b || parent.get(b) === a) continue
    if (parent.has(b)) { shared = true; continue }
    let cursor: Branch | undefined = a
    while (cursor && cursor !== b) cursor = parent.get(cursor)
    if (cursor) continue
    parent.set(b, a)
    if (r.type === "birth") children.set(b, r.to)
    a.children.push(b)
  }
  for (const unit of units) sortChildren(unit.children, b => children.get(b) ?? "", ranks)
  const positions = new Map<string, Point>()
  const widths = new Map<Branch, number>()
  const gap = (items: Branch[]) => items.some(b => b.children.length) ? 88 : 34
  function measure(unit: Branch, depth: number): number {
    unit.depth = depth
    const span = unit.children.reduce((sum, child) => sum + measure(child, depth + 1), 0)
      + (unit.children.length - 1) * gap(unit.children)
    const width = Math.max(unit.width, span)
    widths.set(unit, width)
    return width
  }
  function place(unit: Branch, x: number) {
    unit.members.forEach((id, i) => positions.set(id, {
      x: x - unit.width / 2 + i * (card.width + pairGap), y: unit.depth * row,
    }))
    let left = x - (unit.children.reduce((v, c) => v + widths.get(c)!, 0)
      + (unit.children.length - 1) * gap(unit.children)) / 2
    for (const child of unit.children) {
      place(child, left + widths.get(child)! / 2)
      left += widths.get(child)! + gap(unit.children)
    }
  }
  let x = 0
  for (const root of units.filter(b => !parent.has(b))) {
    const width = measure(root, 0)
    place(root, x + width / 2)
    x += width + 120
  }
  return { groups, units, positions, shared }
}

export type Plan = ReturnType<typeof arrange>

// Jika satu cabang punya beberapa keluarga asal, ELK mengurangi simpang garis.
export async function sharedPositions(tree: Tree, plan: Plan) {
  const { default: ELK } = await import("elkjs/lib/elk.bundled.js")
  const edges = new Map<string, { id: string; sources: string[]; targets: string[] }>()
  for (const r of tree.relations.filter(isParent)) {
    const a = plan.groups.get(r.from)!.id, b = plan.groups.get(r.to)!.id
    const id = `${a}:${b}`
    if (a !== b) edges.set(id, { id, sources: [a], targets: [b] })
  }
  const elk = new ELK()
  const ordered = plan.units.toSorted((a, b) => plan.positions.get(a.id)!.x - plan.positions.get(b.id)!.x)
  const layout = await elk.layout({
    id: "layout-root", layoutOptions: { "elk.algorithm": "layered", "elk.direction": "DOWN",
      "elk.spacing.nodeNode": "48", "elk.layered.spacing.nodeNodeBetweenLayers": "105",
      "elk.layered.considerModelOrder.strategy": "NODES_AND_EDGES",
      "elk.layered.crossingMinimization.forceNodeModelOrder": "true" },
    children: ordered.map(b => ({ id: b.id, width: b.width, height: card.height })),
    edges: [...edges.values()],
  })
  const positions = new Map<string, Point>()
  for (const node of layout.children ?? []) {
    plan.groups.get(node.id)!.members.forEach((id, i) => positions.set(id, {
      x: (node.x ?? 0) + i * (card.width + pairGap), y: node.y ?? 0,
    }))
  }
  return positions
}

export function visibleBranches(plan: Plan, folded: Set<string>, depth: number) {
  const hidden = new Set<string>()
  function hide(unit: Branch) {
    unit.members.forEach(id => hidden.add(id))
    unit.children.forEach(hide)
  }
  for (const unit of plan.units) {
    if (!hidden.has(unit.id) && (folded.has(unit.id) || unit.depth + 1 === depth)) unit.children.forEach(hide)
  }
  return hidden
}
