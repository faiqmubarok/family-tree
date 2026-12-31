import { isDeepStrictEqual as equal } from "node:util"
import { RequestError } from "@/lib/api"
import { isPair, personSchema, treeSchema, type Relation, type Tree } from "../data/family-validation"
import type { Changes, Conflict, FamilyOperation } from "../data/operation-validation"
import { linkPerson, other } from "./graph"
import { likelyDuplicates, nameCandidates } from "./duplicates"

export function revisionConflict(revision: number) {
  return new RequestError("Pohon telah berubah. Tinjau data terbaru dan konfirmasikan kembali.", 409,
    { code: "REVISION_CONFLICT", revision })
}

export function applyOperation(tree: Tree, op: FamilyOperation, revision: number) {
  const fail = (code: string, message: string): never => {
    throw new RequestError(message, 409, { code, revision })
  }
  const relationError = () => fail("RELATION_CONFLICT", "Hubungan telah berubah. Periksa kembali kerabat yang dipilih.")
  const people = new Map(tree.people.map(p => [p.id, p]))
  const find = (id: string) => people.get(id) ?? fail("PERSON_DELETED", "Anggota sudah dihapus.")
  const related = (id: string) => tree.relations.filter(r => r.from === id || r.to === id)
  const edgeKey = (r: Pick<Relation, "from" | "to">) => [r.from, r.to].sort().join(":")
  const edges = new Map(tree.relations.map(r => [edgeKey(r), r]))
  const finish = (next: Tree, inverse: FamilyOperation, summary: string) => {
    const parsed = treeSchema.safeParse(next)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      if (!issue.path.length) return fail("RELATION_CONFLICT", issue.message)
      throw parsed.error
    }
    return { tree: parsed.data, inverse, summary: summary.slice(0, 120) }
  }
  const unchanged = { tree, inverse: undefined, summary: "" }
  const withPeople = () => ({ ...tree, people: [...people.values()] })
  function relations(items: Relation[], remove: boolean) {
    const changed: Relation[] = []
    for (const r of items) {
      find(r.from)
      find(r.to)
      const key = edgeKey(r)
      const existing = edges.get(key)
      if (existing && !equal(existing, r)) return relationError()
      if (!!existing !== remove) continue
      if (remove) edges.delete(key)
      else edges.set(key, r)
      changed.push(r)
    }
    if (!changed.length) return unchanged
    return finish({ ...tree, relations: [...edges.values()] },
      { type: remove ? "restore-relations" : "unlink-relation", relations: changed },
      `${remove ? "Lepas" : "Tambah"} hubungan: ${find(changed[0].from).name} dan ${find(changed[0].to).name}`)
  }
  switch (op.type) {
    case "add-person":
    case "link-person":
    case "restore-person": {
      const person = op.type === "link-person" ? find(op.personId) : op.person
      let items: Relation[]
      if (op.type === "restore-person") {
        items = op.relations
        for (const r of items) {
          if (r.from !== person.id && r.to !== person.id) return relationError()
          find(other(r, person.id))
        }
      } else {
        const { anchorId, choice, kind, secondParentId } = op
        if (anchorId) find(anchorId)
        if (secondParentId) {
          find(secondParentId)
          const pair = edges.get(edgeKey({ from: anchorId, to: secondParentId }))
          if (choice !== "child" || !pair || !isPair(pair)) return relationError()
        }
        if (anchorId === person.id) return relationError()
        items = linkPerson(tree, person, anchorId, choice, kind, secondParentId).relations.slice(tree.relations.length)
        if (op.type === "link-person") return relations(items, false)
      }
      if (people.has(person.id)) {
        if (equal(find(person.id), person) && items.every(r => equal(edges.get(edgeKey(r)), r))) return unchanged
        return fail("PERSON_ID_CONFLICT", "ID anggota sudah digunakan dengan data berbeda.")
      }
      const next = { ...tree, people: [...tree.people, person], relations: [...tree.relations, ...items] }
      const candidates = likelyDuplicates(nameCandidates(tree, person.name), person, next)
      if (candidates.some(c => !op.reviewed?.includes(c.person.id))) {
        throw new RequestError("Periksa anggota yang mungkin sama.", 409,
          { code: "POSSIBLE_DUPLICATE", revision, candidates })
      }
      return finish(next, { type: "delete-person", person, relations: items },
        `${op.type === "add-person" ? "Tambah" : "Pulihkan"} ${person.name}`)
    }
    case "delete-person": {
      const person = find(op.person.id)
      const items = related(person.id)
      if (!equal(person, op.person) || !equal(new Set(items), new Set(op.relations)))
        return fail("RELATION_CONFLICT", "Profil atau hubungan sudah berubah. Periksa kembali sebelum menghapus.")
      people.delete(person.id)
      const next = { ...withPeople(), relations: tree.relations.filter(r => r.from !== person.id && r.to !== person.id) }
      // Profil ini sudah berdampingan dengan kandidat lama. Kandidat baru tetap memblokir Undo.
      const reviewed = likelyDuplicates(nameCandidates(next, person.name), person, tree).map(c => c.person.id)
      return finish(next, { type: "restore-person", person, relations: items, reviewed }, `Hapus ${person.name}`)
    }
    case "update-person": {
      const person = { ...find(op.personId) }
      const inverse: Changes = {}
      const conflicts: Conflict[] = []
      for (const field of Object.keys(op.changes) as (keyof Changes)[]) {
        const delta = op.changes[field]!
        const before = personSchema.shape[field].parse(delta.before)
        const after = personSchema.shape[field].parse(delta.after)
        const current = person[field]
        if (before === after || current === after) continue
        if (current !== before) conflicts.push({ field, before, after, current })
        else {
          Object.assign(person, { [field]: after })
          inverse[field] = { before: after, after: current }
        }
      }
      if (conflicts.length) throw new RequestError("Data anggota telah diperbarui.", 409,
        { code: "FIELD_CONFLICT", revision, conflicts })
      if (!Object.keys(inverse).length) return unchanged
      people.set(person.id, person)
      return finish(withPeople(), { ...op, changes: inverse }, `Edit ${person.name}`)
    }
    case "unlink-relation":
    case "restore-relations":
      return relations(op.relations, op.type === "unlink-relation")
    case "move-person":
    case "reset-layout": {
      const moves = []
      const seen = new Set<string>()
      for (const { personId, before, after } of op.type === "move-person" ? [op] : op.moves) {
        const person = { ...find(personId) }
        if (seen.has(personId)) throw new RequestError("Posisi ganda.", 422)
        seen.add(personId)
        const current = person.position ?? null
        if (equal(before, after) || equal(current, after)) continue
        if (!equal(before, current)) return fail("FIELD_CONFLICT", "Posisi kartu berubah. Periksa posisi terbaru.")
        if (after) person.position = after
        else delete person.position
        people.set(personId, person)
        moves.push({ personId, before: after, after: current })
      }
      if (!moves.length) return unchanged
      return finish(withPeople(), { type: "reset-layout", moves }, "Ubah posisi kartu")
    }
    case "rename-family":
      if (tree.title === op.after || op.before === op.after) return unchanged
      if (tree.title !== op.before) return fail("FIELD_CONFLICT", "Nama keluarga telah berubah. Periksa nama terbaru.")
      return finish({ ...tree, title: op.after }, { ...op, after: tree.title, before: op.after }, "Ubah nama keluarga")
  }
}
