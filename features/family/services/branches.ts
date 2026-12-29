import { isPair, isParent, type Tree } from "../data/family-validation"

export type BranchChoice = { id: string; label: string; roots: string[]; children: string[] }

export function branchIndex(tree: Tree) {
  const people = new Map(tree.people.map(p => [p.id, p]))
  const children = new Map(tree.people.map(p => [p.id, new Set<string>()]))
  const partners = new Map(tree.people.map(p => [p.id, new Set<string>()]))
  const choices = new Map<string, BranchChoice>()
  for (const r of tree.relations) {
    if (isParent(r)) children.get(r.from)!.add(r.to)
    if (isPair(r)) {
      partners.get(r.from)!.add(r.to)
      partners.get(r.to)!.add(r.from)
    }
  }

  // Cabang pasangan hanya mengikuti anak yang tercatat pada kedua orang tua.
  const covered = new Set<string>()
  for (const { from, to, type } of tree.relations.filter(isPair)) {
    const shared = [...children.get(from)!].filter(id => children.get(to)!.has(id))
    if (!shared.length) continue
    const id = [from, to].sort().join(":")
    const names = `${people.get(from)!.name} & ${people.get(to)!.name}`
    choices.set(id, { id, label: type === "former" ? `${names} (mantan pasangan)` : names, roots: [from, to], children: shared })
    for (const parent of [from, to]) {
      if (partners.get(parent)!.size === 1 && children.get(parent)!.size === shared.length) covered.add(parent)
    }
  }
  for (const { id, name } of tree.people) {
    const kids = children.get(id)!
    if (!kids.size || covered.has(id)) continue
    choices.set(id, { id, label: `Semua keturunan ${name}`, roots: [id], children: [...kids] })
  }

  function members(choice: BranchChoice) {
    const descendants = new Set(choice.children)
    for (const id of descendants) for (const child of children.get(id)!) descendants.add(child)
    // Pasangan ikut terlihat, tetapi tidak menjadi titik awal penelusuran baru.
    const ids = new Set([...choice.roots, ...descendants])
    if (choice.roots.length === 1) descendants.add(choice.roots[0])
    for (const id of descendants) for (const partner of partners.get(id)!) ids.add(partner)
    return ids
  }

  function project(choice: BranchChoice): Tree {
    const ids = members(choice)
    return {
      title: tree.title,
      people: tree.people.filter(p => ids.has(p.id)).map(p => ({ ...p, position: undefined })),
      relations: tree.relations.filter(r => ids.has(r.from) && ids.has(r.to)),
    }
  }
  return { choices, members, project }
}

export type BranchIndex = ReturnType<typeof branchIndex>
