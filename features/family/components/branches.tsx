import { memo } from "react"
import { ChevronDown, ChevronUp, Heart, HeartCrack } from "lucide-react"
import type { Tree } from "../data/family-validation"
import { connections } from "../services/connections"
import { card, type Plan, type Point } from "../services/layout"

type Props = {
  tree: Tree; plan: Plan; points: Map<string, Point>; path: string[]
  toggle: (id: string) => void
}

export default memo(function Branches({ tree, plan, points, path, toggle }: Props) {
  const { center, lines, pairs } = connections(tree, plan, points, path)
  const controls: React.ReactNode[] = []
  for (const pair of pairs) controls.push(<span key={pair.key} className="pair-mark" style={{ left: pair.x, top: pair.y }}>
    {pair.former ? <HeartCrack /> : <Heart fill="currentColor" />}
  </span>)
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
    <svg className="connections" width="1" height="1" aria-hidden="true">{lines.map(line =>
      <path key={line.key} d={line.d} data-highlight={line.highlight} strokeDasharray={line.dash?.join(" ")} />)}</svg>
    {controls}
  </>
})
