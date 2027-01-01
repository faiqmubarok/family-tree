import type { Tree } from "../../data/family-validation"
import { connections } from "../connections"
import { ageLabel } from "../dates"
import { arrange, card, sharedPositions, type Point } from "../layout"
import { shortName } from "../lineage"

export type Options = {
  format: "pdf-digital" | "pdf-print" | "png"
  scope: "current" | "all"
  includePhotos: boolean
  includeAge: boolean
  paperSize: "A4" | "A3"
  imageScale: 2 | 3
}
export type Progress = (message: string) => void
export type Layout = ReturnType<typeof layout>
export type Snapshot = { tree: Tree; layout: Layout }

export function filename(title: string) {
  return Array.from(title.replace(/[^\p{L}\p{M}\p{N}.-]+/gu, "-")).slice(0, 56).join("").replace(/^[.-]+|[.-]+$/g, "") || "Keluarga"
}

export function selectTree(tree: Tree, ids: Set<string>): Tree {
  return {
    title: tree.title,
    people: tree.people.filter(p => ids.has(p.id)),
    relations: tree.relations.filter(r => ids.has(r.from) && ids.has(r.to)),
  }
}

export function layout(tree: Tree, plan = arrange(tree), positions = plan.positions) {
  if (!tree.people.length) throw new Error("Tidak ada anggota untuk diekspor.")
  const coords = tree.people.map(p => positions.get(p.id)!)
  const left = Math.min(...coords.map(p => p.x)) - 48
  const top = Math.min(...coords.map(p => p.y)) - 48
  const points = new Map<string, Point>()
  const nodes = tree.people.map((p, i) => {
    const point = { x: coords[i].x - left, y: coords[i].y - top }
    points.set(p.id, point)
    return { ...point, id: p.id, name: shortName(p), age: ageLabel(p), gender: p.gender, photo: p.photo,
      initials: p.name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join("").toUpperCase() }
  })
  const { lines, pairs } = connections(tree, plan, points)
  return {
    nodes, lines, pairs,
    width: Math.ceil(Math.max(...nodes.map(p => p.x)) + card.width + 48),
    height: Math.ceil(Math.max(...nodes.map(p => p.y)) + card.height + 48),
    levels: Math.max(...plan.units.map(u => u.depth)) + 1,
  }
}

export async function snapshot(source: Tree, current?: Map<string, Point>): Promise<Snapshot> {
  const tree = current ? selectTree(source, new Set(current.keys())) : source
  const plan = arrange(tree)
  if (current) return { tree, layout: layout(tree, plan, current) }
  const auto = plan.shared ? await sharedPositions(tree, plan).catch(() => plan.positions) : plan.positions
  const positions = new Map(tree.people.map(p => [p.id, p.position ?? auto.get(p.id)!]))
  return { tree, layout: layout(tree, plan, positions) }
}

export function digitalSize({ width, height }: Layout) {
  const scale = Math.min(.75, 14400 / width, 14400 / height)
  return { width: width * scale, height: height * scale, scale }
}
