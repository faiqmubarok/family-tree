import { useCallback, useMemo, useState } from "react"
import { useReactFlow, type Viewport } from "@xyflow/react"
import type { Tree } from "../data/family-validation"
import { branchIndex } from "../services/branches"
import { arrange } from "../services/layout"

type View = { id: string; depth: number; folded: Set<string> }
type Target = { tick: number; id?: string; viewport?: Viewport }
const initial = (id = ""): View => ({ id, depth: 0, folded: new Set() })

export function useBranches(tree: Tree, focus?: string) {
  const { getViewport } = useReactFlow()
  const index = useMemo(() => branchIndex(tree), [tree])
  const [view, setView] = useState(() => initial())
  const [history, setHistory] = useState<(View & { viewport: Viewport })[]>([])
  const [target, setTarget] = useState<Target>({ id: focus, tick: 0 })
  const branch = index.choices.get(view.id)
  if (view.id && !branch) {
    // Akar dihapus atau tak memiliki keturunan lagi setelah penyuntingan.
    setView(initial())
    setHistory([])
    setTarget(t => ({ tick: t.tick + 1 }))
  }
  const visible = useMemo(() => branch ? index.project(branch) : tree, [branch, index, tree])
  const plan = useMemo(() => arrange(visible), [visible])
  const levels = Math.max(0, ...plan.units.map(u => u.depth + 1))

  function choose(id: string) {
    const previous = history.findIndex(h => h.id === id)
    if (previous !== -1) {
      const { viewport, ...saved } = history[previous]
      setView(saved)
      setHistory(history.slice(0, previous))
      setTarget(t => ({ tick: t.tick + 1, viewport }))
    } else if (id !== view.id) {
      setHistory([...history, { ...view, viewport: getViewport() }])
      setView(initial(id))
      setTarget(t => ({ tick: t.tick + 1 }))
    }
  }
  function locate(id: string, path: string[] = [id], updated?: Tree) {
    const latest = branch && updated ? branchIndex(updated) : null
    const nextBranch = latest?.choices.get(view.id)
    const members = latest && nextBranch ? latest.members(nextBranch) : plan.groups
    if (branch && path.some(key => !members.has(key))) {
      setHistory([])
      setView(initial())
    } else setView(v => ({ ...v, depth: 0, folded: new Set() }))
    setTarget(t => ({ tick: t.tick + 1, id }))
  }
  function filter(depth: number) {
    setView(v => ({ ...v, depth, folded: new Set() }))
    setTarget(t => ({ tick: t.tick + 1 }))
  }
  const fold = useCallback((folded: Set<string>, expand = false) => {
    setView(v => ({ ...v, folded, depth: expand ? 0 : v.depth }))
  }, [])
  return {
    index, branch, visible, plan, levels, target, choose, locate, filter,
    previous: history.findLast(h => index.choices.has(h.id))?.id ?? "",
    depth: view.depth, folded: view.folded, fold,
  }
}
