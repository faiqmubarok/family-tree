import { memo } from "react"
import { ChevronDown, ChevronUp, Heart, HeartCrack } from "lucide-react"
import { isParent, type Relation, type Tree } from "../data/family-validation"
import { card, type Plan, type Point } from "../services/layout"

type Props = {
  tree: Tree; plan: Plan; points: Map<string, Point>; path: string[]
  toggle: (id: string) => void
}

function elbow(a: Point, b: Point, y: number) {
  const r = Math.min(14, Math.abs(a.x - b.x) / 2, Math.abs(y - a.y), Math.abs(b.y - y))
  const dx = Math.sign(b.x - a.x) * r
  return `M${a.x} ${a.y}V${y - Math.sign(y - a.y) * r}Q${a.x} ${y} ${a.x + dx} ${y} H${b.x - dx}Q${b.x} ${y} ${b.x} ${y + Math.sign(b.y - y) * r}V${b.y}`
}

export default memo(function Branches({ tree, plan, points, path, toggle }: Props) {
  const lines: React.ReactNode[] = []
  const controls: React.ReactNode[] = []
  const center = (id: string) => {
    const point = points.get(id)!
    return { x: point.x + card.width / 2, y: point.y + card.height / 2 }
  }
  const next = new Map(path.map((id, i) => [id, path[i + 1]]))
  const onPath = (r: Relation) => next.get(r.from) === r.to || next.get(r.to) === r.from
  const parents = new Map<string, Relation[]>()
  for (const r of tree.relations) {
    if (!points.has(r.from) || !points.has(r.to)) continue
    if (isParent(r)) {
      const list = parents.get(r.to) ?? []
      list.push(r)
      parents.set(r.to, list)
      continue
    }
    const a = center(r.from), b = center(r.to)
    const key = `${r.from}/${r.to}`
    lines.push(<path key={key} d={`M${a.x} ${a.y}L${b.x} ${b.y}`} data-highlight={onPath(r)}
      strokeDasharray={r.type !== "partner" ? "6 5" : undefined} />)
    if (r.type !== "sibling") {
      controls.push(<span key={key} className="pair-mark" style={{ left: (a.x+b.x)/2, top: (a.y+b.y)/2 }}>
        {r.type === "partner" ? <Heart fill="currentColor" /> : <HeartCrack />}
      </span>)
    }
  }
  for (const [child, list] of parents) {
    const target = center(child)
    const seen = new Set<string>()
    for (const r of list) {
      if (seen.has(r.from)) continue
      const spouse = list.find(l => l !== r && !seen.has(l.from) && plan.groups.get(l.from) === plan.groups.get(r.from))
      const a = center(r.from), b = spouse ? center(spouse.from) : a
      if (spouse) seen.add(spouse.from)
      seen.add(r.from)
      const start = { x: (a.x+b.x)/2, y: (a.y+b.y)/2 }
      const mid = start.y + (target.y - start.y) / 2 + 10
      lines.push(<path key={`${child}-${r.from}`} data-highlight={onPath(r) || !!spouse && onPath(spouse)}
        strokeDasharray={r.type === "birth" ? undefined : "6 6"} d={elbow(start, target, mid)} />)
    }
  }
  for (const unit of plan.units) {
    if (!unit.children.length || !points.has(unit.id)) continue
    const kids = unit.children
    const open = points.has(kids[0].id)
    const a = center(unit.members[0]), b = center(unit.members[1] ?? unit.id)
    const action = open ? "Tutup cabang" : "Buka cabang"
    controls.push(<button key={`fold-${unit.id}`} type="button" title={action}
      aria-label={`${action} (${kids.length})`} aria-expanded={open} className="fold nodrag nopan"
      style={{ left: (a.x + b.x) / 2, top: (a.y+b.y) / 2 + card.height / 2 + 20 }}
      onClick={() => toggle(unit.id)}>
      {open ? <ChevronUp /> : <><ChevronDown /> {kids.length}</>}
    </button>)
  }
  return <>
    <svg className="connections" width="1" height="1" aria-hidden="true">{lines}</svg>
    {controls}
  </>
})
