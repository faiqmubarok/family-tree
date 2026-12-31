import { strict as assert } from "node:assert"
import { test } from "node:test"
import { blank, type Tree } from "../features/family/data/family-validation"
import { operationSchema, type FamilyOperation } from "../features/family/data/operation-validation"
import { applyOperation } from "../features/family/services/operations"
import { example } from "./example"

const run = (tree: Tree, op: FamilyOperation) => applyOperation(tree, operationSchema.parse(op), 101)
const add = (id: string, name: string) => ({
  type: "add-person", person: { ...blank, id, name, birth: "2000-02-01" },
  anchorId: "3", choice: "child", kind: "birth", secondParentId: "",
} as const)
const edit = (personId: string, after: string): FamilyOperation => ({
  type: "update-person", personId, changes: { city: { before: "Bandung", after } },
})

test("Tambah bersamaan, retry idempoten, benturan ID dan tinjauan duplikat per kandidat", () => {
  const first = add("a", "Ahmad")
  const a = run(example, first)
  const b = run(a.tree, add("b", "Budi"))
  assert.deepEqual(b.tree.people.slice(-2).map(p => p.name), ["Ahmad", "Budi"])
  assert.equal(run(b.tree, first).inverse, undefined)
  assert.throws(() => run(b.tree, add("a", "Ali")), /ID anggota/)
  assert.throws(() => run(b.tree, add("c", "Ahmad")), /mungkin sama/)
  const c = run(b.tree, { ...add("c", "Ahmad"), reviewed: ["a"] })
  assert.throws(() => run(c.tree, { ...add("d", "Ahmad"), reviewed: ["a"] }), /mungkin sama/)
})

test("Gabung kolom dan profil independen; tolak konflik nyata serta profil hilang", () => {
  const a = run(example, edit("3", "Solo"))
  const b = run(a.tree, edit("4", "Bogor"))
  const c = run(b.tree, { type: "update-person", personId: "3", changes: { work: { before: "Arsitek", after: "Guru" } } })
  assert.equal(c.tree.people[2].city, "Solo")
  assert.equal(c.tree.people[3].city, "Bogor")
  assert.equal(run(c.tree, edit("3", "Solo")).inverse, undefined)
  assert.equal(run(c.tree, edit("3", "Bandung")).inverse, undefined)
  assert.throws(() => run(c.tree, edit("3", "Depok")), { details: { code: "FIELD_CONFLICT", revision: 101,
    conflicts: [{ field: "city", before: "Bandung", current: "Solo", after: "Depok" }] } })
  assert.throws(() => run(c.tree, edit("hilang", "Solo")), /dihapus/)
})

test("Posisi terpisah dari biodata, hubungan ilegal ditolak", () => {
  const a = run(example, edit("3", "Solo"))
  const b = run(a.tree, { type: "move-person", personId: "3", before: null, after: { x: 42, y: 5 } })
  assert.equal(b.tree.people[2].city, "Solo")
  assert.throws(() => run(b.tree, { type: "link-person", personId: "1", anchorId: "7",
    choice: "child", kind: "birth", secondParentId: "" }), /leluhur/)
  assert.throws(() => run(b.tree, { ...add("test", "Dewi"), secondParentId: "missing" }), /dihapus/)
  assert.throws(() => operationSchema.parse({ type: "update-person", personId: "3", changes: { id: { before: "3", after: "1" } } }))
})
