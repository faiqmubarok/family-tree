import type { FamilyOperation } from "../data/operation-validation"
import { memo, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, useSyncExternalStore } from "react"
import {
  Background, BackgroundVariant, MiniMap, ReactFlow, useReactFlow, ViewportPortal,
  type Node, type NodeProps, type ReactFlowInstance, type Viewport,
} from "@xyflow/react"
import { Hand, Maximize, Minus, MousePointer2, Plus, Redo2, Undo2, Workflow } from "lucide-react"
import { toast } from "sonner"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { Portrait } from "./portrait"
import Branches from "./branches"
import { arrange, card, sharedPositions, visibleBranches, type Plan, type Point } from "../services/layout"
import { ageLabel } from "../services/dates"
import { shortName } from "../services/lineage"
import type { Person, Tree } from "../data/family-validation"

type ProfileNode = Node<{ person: Person; mine: boolean; highlight: boolean; dim: boolean }, "person">
const nodeTypes = {
  person: memo(function PersonNode({ data }: NodeProps<ProfileNode>) {
    return <div className="person" data-active={data.highlight} data-dim={data.dim}>
      {data.mine && <span className="mine">Anda</span>}
      <Portrait person={data.person} badge />
      <strong title={data.person.name}>{shortName(data.person)}</strong>
      <span className="years">{ageLabel(data.person) || data.person.nickname || "-"}</span>
    </div>
  }),
}

export const duration = () => matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 330

type Props = {
  tree: Tree; admin: boolean; mine?: string; plan: Plan; depth: number; path: string[]
  focus?: string; focusTick: number; selected?: string; active: boolean
  open: (id: string) => void; viewport?: Viewport
  folded: Set<string>; fold: (next: Set<string>, expand?: boolean) => void
  save?: (operation: FamilyOperation) => Promise<Tree | false>
  dragState: (active: boolean) => void
  undo?: () => void; redo?: () => void; pending: boolean
}

function viewFor(flow: ReactFlowInstance<ProfileNode>, nodes: ProfileNode[], width: number, height: number, initial = false) {
  const { x, y, width: w, height: h } = flow.getNodesBounds(nodes)
  const mobile = width <= 700
  const top = width <= 970 ? 136 : 88
  const bottom = mobile ? 100 : width < 801 ? 95 : 134
  const available = Math.min((width - (mobile ? 28 : 112)) / w, (height - bottom - top) / h)
  const readable = mobile ? Math.max(0.62, Math.min(0.82, (width - 22) / (3 * card.width + 68))) : 0.75
  const zoom = Math.max(initial ? readable : 0.04, Math.min(available, 1.08))
  let centerX = x + w / 2, centerY = y + h / 2
  if (initial && zoom > available) {
    // Buka di sekitar anggota sendiri, tanpa memotong pohon atau membatasi geseran.
    const start = nodes.find(n => n.data.mine)
    if (start && w * zoom > width - 28) centerX = start.position.x + card.width / 2
    if (h * zoom > height - top - bottom) centerY = start ? start.position.y + card.height / 2 : y + (height - top - bottom) / (2 * zoom)
  }
  return { x: width / 2 - centerX * zoom, y: (height + top - bottom) / 2 - centerY * zoom, zoom }
}

function smallScreen(listener: () => void) {
  const media = matchMedia("(max-width: 700px)")
  media.addEventListener("change", listener)
  return () => media.removeEventListener("change", listener)
}

export default memo(function Canvas({ tree, admin, plan, mine, selected, path, depth, focus, focusTick, open,
  save, dragState, undo, redo, pending, folded, fold, active, viewport }: Props) {
  const flow = useReactFlow<ProfileNode>()
  const frame = useRef<HTMLDivElement>(null)
  const mobile = useSyncExternalStore(smallScreen, () => matchMedia("(max-width: 700px)").matches, () => false)
  const [hand, setHand] = useState(false)
  const canMoveCard = active && admin && !mobile && !hand && !pending
  const [zoom, setZoom] = useState(1)
  const [drag, setDrag] = useState<{ id: string; position: Point }>()
  const [layout, setLayout] = useState<{ plan: Plan; positions: Map<string, Point> }>()
  const [ready, setReady] = useState(false)
  const [moved, setMoved] = useState(false)
  const hidden = useMemo(() => visibleBranches(plan, folded, depth), [plan, folded, depth])
  const compact = useMemo(() => {
    if (!hidden.size) return plan
    return arrange({
      ...tree, people: tree.people.filter(p => !hidden.has(p.id)),
      relations: tree.relations.filter(r => !hidden.has(r.from) && !hidden.has(r.to)),
    })
  }, [hidden, plan, tree])
  const auto = layout?.plan === plan && !hidden.size ? layout.positions : compact.positions
  useEffect(() => {
    if (!plan.shared || hidden.size) return
    let current = true
    sharedPositions(tree, plan).then(positions => {
      if (current) setLayout({ plan, positions })
    }).catch(() => toast.error("Tata letak alternatif dipakai."))
    return () => { current = false }
  }, [tree, plan, hidden.size])

  const { nodes, points } = useMemo(() => {
    const points = new Map<string, Point>()
    const nodes: ProfileNode[] = []
    const highlighted = new Set(path)
    for (const person of tree.people) {
      const id = person.id
      if (hidden.has(id)) continue
      const position = id === drag?.id ? drag.position : person.position ?? auto.get(id)!
      points.set(id, position)
      nodes.push({ id, position, type: "person", ...card,
        ariaLabel: [`Profil ${person.name}`, ageLabel(person)].filter(Boolean).join(", "),
        data: { person, mine: id === mine, highlight: highlighted.has(id),
          dim: !!path.length && !highlighted.has(id) },
      })
    }
    return { nodes, points }
  }, [auto, drag, hidden, mine, path, tree])
  const displayed = useMemo(() => {
    if (path.length || !selected) return nodes
    return nodes.map(n => n.id === selected ? { ...n, data: { ...n.data, highlight: true } } : n)
  }, [nodes, path, selected])

  function fit(instance: ReactFlowInstance<ProfileNode>, initial = false) {
    const el = frame.current
    if (!el || !el.clientWidth || !nodes.length) return
    const viewport = viewFor(instance, nodes, el.clientWidth, el.clientHeight, initial)
    void instance.setViewport(viewport, { duration: initial ? 0 : duration() })
    setZoom(viewport.zoom)
  }
  const lastFocus = useRef(-1)
  useEffect(() => {
    if (!active || !ready || lastFocus.current === focusTick) return
    const target = focus && points.get(focus)
    const raf = requestAnimationFrame(() => {
      lastFocus.current = focusTick
      if (viewport) {
        setMoved(true)
        void flow.setViewport(viewport, { duration: duration() })
      } else if (!target && focusTick > 0) {
        setMoved(false)
      }
      if (target) {
        setMoved(true)
        if (path.length && frame.current) {
          void flow.setViewport(viewFor(flow, nodes.filter(n => n.data.highlight), frame.current.clientWidth, frame.current.clientHeight), { duration: duration() })
        } else void flow.setCenter(target.x + card.width/2, target.y + card.height/2, { zoom: 1, duration: duration() })
      }
    })
    return () => cancelAnimationFrame(raf)
  }, [focusTick, ready, focus, active, nodes, path, points, flow, viewport])
  const resize = useEffectEvent((el: HTMLDivElement) => {
    if (!el.clientWidth || !nodes.length) return
    const viewport = viewFor(flow, nodes, el.clientWidth, el.clientHeight, true)
    void flow.setViewport(viewport)
    setZoom(viewport.zoom)
  })
  useEffect(() => {
    const el = frame.current
    if (!active || !ready || !el || moved) return
    const observer = new ResizeObserver(() => resize(el))
    observer.observe(el)
    return () => observer.disconnect()
  }, [active, moved, ready, depth, folded, focusTick])
  const toggle = useCallback((id: string) => {
    const unit = plan.groups.get(id)!
    const next = new Set(folded)
    if (hidden.has(unit.children[0].id)) {
      next.delete(id)
      if (depth === unit.depth + 1) {
        for (const other of plan.units) if (other.depth === unit.depth && other !== unit) next.add(other.id)
      }
    } else next.add(id)
    setMoved(false)
    fold(next, depth === unit.depth + 1)
  }, [depth, fold, folded, hidden, plan])
  function move(id: string, position: Point) {
    if (!save) return
    setMoved(true)
    const before = tree.people.find(p => p.id === id)?.position ?? null
    void save({ type: "move-person", personId: id, before, after: position }).finally(() => setDrag(undefined))
  }
  async function reset() {
    if (!save) return
    const moves = tree.people.flatMap(p => p.position ? [{ personId: p.id, before: p.position, after: null }] : [])
    if (moves.length && !await save({ type: "reset-layout", moves })) return
    fold(new Set(), true)
    setMoved(false)
    toast.success("Silsilah dirapikan")
  }
  return <div className="canvas" ref={frame}>
    <ReactFlow<ProfileNode> nodes={displayed} nodeTypes={nodeTypes}
      nodesDraggable={canMoveCard} nodesConnectable={false} elementsSelectable={false}
      nodesFocusable panOnDrag zoomOnDoubleClick={false} minZoom={0.04} maxZoom={2.5}
      deleteKeyCode={null} panActivationKeyCode="Space" proOptions={{ hideAttribution: true }}
      onInit={instance => { fit(instance, true); setReady(true) }}
      onMoveStart={e => { if (e) setMoved(true) }}
      onMove={(_, vp) => setZoom(vp.zoom)}
      onNodeClick={(_, n) => open(n.id)}
      onNodeDragStart={() => { dragState(true); setMoved(true) }}
      onNodeDrag={(_, n) => setDrag({ id: n.id, position: n.position })}
      onNodeDragStop={(_, n) => { dragState(false); move(n.id, n.position) }}
      onKeyDown={e => {
        const id = (e.target as HTMLElement).closest(".react-flow__node")?.getAttribute("data-id")
        if (!id) return
        if (e.key === "Enter" || e.key === " ") open(id)
        if (canMoveCard && e.key.startsWith("Arrow")) {
          e.preventDefault()
          const { x, y } = points.get(id)!
          move(id, { x: x + (e.key === "ArrowLeft" ? -20 : e.key === "ArrowRight" ? 20 : 0),
            y: y + (e.key === "ArrowUp" ? -20 : e.key === "ArrowDown" ? 20 : 0) })
        }
      }}
    >
      <Background variant={BackgroundVariant.Dots} gap={22} size={1.15} color="var(--dots)" />
      <ViewportPortal><Branches {...{ tree, plan, points, path, toggle }} /></ViewportPortal>
      <MiniMap pannable zoomable nodeBorderRadius={12} nodeColor={n => n.id === selected ? "var(--primary)" : "var(--map-node)"}
        maskColor="var(--map-mask)" maskStrokeColor="var(--primary)" maskStrokeWidth={2} ariaLabel="Peta mini" />
    </ReactFlow>
    <div className="zoom-bar dock">
      <Button variant="ghost" size="icon" title="Perkecil" aria-label="Perkecil" onClick={() => { setMoved(true); void flow.zoomOut({ duration: duration() }) }}><Minus /></Button>
      <button type="button" title="Zoom 100%" onClick={() => { setMoved(true); void flow.zoomTo(1, { duration: duration() }) }}>{Math.round(zoom*100)}%</button>
      <Button variant="ghost" size="icon" title="Perbesar" aria-label="Perbesar" onClick={() => { setMoved(true); void flow.zoomIn({ duration: duration() }) }}><Plus /></Button>
      <Separator orientation="vertical" />
      <Button variant="ghost" size="icon" aria-label="Muat seluruh pohon" title="Muat seluruh pohon" onClick={() => {
        setMoved(true)
        fit(flow)
      }}><Maximize /></Button>
    </div>
    {admin && <div className="tool-bar dock">
      <ToggleGroup value={[hand ? "hand" : "select"]} spacing={1} onValueChange={v => v.length && setHand(v[0] === "hand")} aria-label="Alat kanvas">
        <ToggleGroupItem value="select" aria-label="Pilih dan pindahkan" title="Pilih dan pindahkan"><MousePointer2 fill="currentColor" /></ToggleGroupItem>
        <ToggleGroupItem value="hand" aria-label="Geser kanvas" title="Geser kanvas"><Hand /></ToggleGroupItem>
      </ToggleGroup>
      <Separator orientation="vertical" />
      <Button variant="ghost" size="icon" aria-label="Urungkan" title="Urungkan" disabled={!undo || pending} onClick={() => undo?.()}><Undo2 /></Button>
      <Button variant="ghost" size="icon" aria-label="Ulangi" title="Ulangi" disabled={!redo || pending} onClick={() => redo?.()}><Redo2 /></Button>
      <Separator orientation="vertical" />
      <Button variant="ghost" size="icon" aria-label="Rapikan silsilah" title="Rapikan silsilah" disabled={pending} onClick={reset}><Workflow /></Button>
    </div>}
  </div>
})
