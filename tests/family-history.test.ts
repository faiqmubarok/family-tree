import { strict as assert } from "node:assert"
import { test } from "node:test"
import { blank } from "../features/family/data/family-validation"
import { operationSchema, type FamilyOperation } from "../features/family/data/operation-validation"
import { applyOperation } from "../features/family/services/operations"
import { example } from "./example"

const add = (id: string): FamilyOperation => ({
  type: "add-person", person: { ...blank, id, name: id }, anchorId: "3",
  choice: "child", kind: "birth", secondParentId: "4",
})

test("Undo/Redo hanya menyentuh profil dan relasi sendiri", () => {
  const first = applyOperation(example, add("Ahmad"), 100)
  const second = applyOperation(first.tree, add("Budi"), 101)
  const undo = applyOperation(second.tree, operationSchema.parse(first.inverse), 102)
  assert.deepEqual(undo.tree, applyOperation(example, add("Budi"), 100).tree)
  const redo = applyOperation(undo.tree, operationSchema.parse(undo.inverse), 103)
  assert.deepEqual(redo.tree.people.slice(-2).map(p => p.id), ["Budi", "Ahmad"])
  const changed = applyOperation(first.tree, { type: "link-person", personId: "Ahmad",
    anchorId: "9", choice: "partner", kind: "birth", secondParentId: "" }, 101)
  assert.throws(() => applyOperation(changed.tree, first.inverse!, 102), /berubah/)
})

test("Inverse hanya untuk kolom yang ditulis; Redo menolak perubahan baru", () => {
  const first = applyOperation(example, { type: "update-person", personId: "3", changes: {
    city: { before: "Bandung", after: "Solo" }, work: { before: "Dokter", after: "Arsitek" },
  } }, 1)
  const other = applyOperation(first.tree, { type: "update-person", personId: "3",
    changes: { work: { before: "Arsitek", after: "Guru" } } }, 2)
  const undo = applyOperation(other.tree, first.inverse!, 3)
  assert.equal(undo.tree.people[2].work, "Guru")
  const changed = applyOperation(undo.tree, { type: "update-person", personId: "3",
    changes: { city: { before: "Bandung", after: "Medan" } } }, 4)
  assert.throws(() => applyOperation(changed.tree, undo.inverse!, 5), /diperbarui/)
})
