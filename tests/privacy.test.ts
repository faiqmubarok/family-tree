import { strict as assert } from "node:assert"
import { test } from "node:test"
import type { Account } from "../features/access/data/access-validation"
import { blank, storedTreeSchema, treeSchema } from "../features/family/data/family-validation"
import { ageLabel, agesForYear, estimatedAge } from "../features/family/services/dates"
import { familyView } from "../features/family/services/family-view"
import { explainConnection, matches } from "../features/family/services/graph"
import { birthRanks } from "../features/family/services/lineage"
import { directoryIndex, emptyFilters } from "../features/family/services/directory"
import { branchIndex } from "../features/family/services/branches"
import { arrange } from "../features/family/services/layout"
import { example } from "./example"

const viewer: Account = { personId: "8", email: "test@example.org", role: "VIEWER", admin: false, local: false }

test("Data lama dan cadangan dibersihkan tanpa mengubah tanggal wafat atau hubungan", () => {
  const people = example.people.map(p => ({ ...p, birthplace: "Kota", birth: `${p.birth}-02-20`, age: 123, cohort: 33 }))
  people[0].death = "2021-12-10"
  people[1].birth = ""
  const raw = { ...example, people }
  assert.equal(treeSchema.safeParse(raw).success, false)
  const clean = storedTreeSchema.parse(raw)
  const expected = structuredClone(example)
  expected.people[0].death = "2021-12-10"
  expected.people[1].birth = ""
  assert.deepEqual(clean, expected)
  assert.deepEqual(storedTreeSchema.parse(clean), clean)
})

test("Respons anggota hanya menyertakan tahun dan email sendiri, sapaan dan filter tetap berfungsi", () => {
  const tree = structuredClone(example)
  tree.people[6].email = "anggota@example.org"
  tree.people[6].phone = "+6281234567890"
  tree.people[7].email = viewer.email
  const view = familyView(viewer, { tree, revision: 5 }, "2026-12-31")
  const people = view.tree.people
  assert.doesNotMatch(JSON.stringify(view), /1997|anggota@example.org/)
  assert.equal(people[6].phone, tree.people[6].phone)
  assert.equal(people[7].email, viewer.email)
  assert.equal(people[7].birth, "2000")
  assert.equal(ageLabel(people[6]), "29 tahun")
  assert.equal(ageLabel(people[0]), "Wafat · 79 tahun")
  assert.equal(estimatedAge({ ...blank, birth: "1990", deceased: true }, 2026), null)
  assert.equal(ageLabel({ ...blank, age: 0 }), "<1 tahun")
  assert.equal(matches(tree.people[6], "1997"), false)
  const next = agesForYear(view.tree, view.asOfYear, 2027)
  assert.equal(ageLabel(next.people[6]), "30 tahun")
  assert.equal(ageLabel(next.people[0]), "Wafat · 79 tahun")
  assert.deepEqual(birthRanks(view.tree), birthRanks(tree))
  assert.deepEqual(explainConnection(view.tree, "8", "10")?.options, explainConnection(tree, "8", "10")?.options)
  const index = directoryIndex(view.tree, arrange(view.tree), branchIndex(view.tree), "2026-12-31", false)
  assert.equal(index.select({ ...emptyFilters, age: "18–30 tahun" }, "Alya", "old")[0].age, 29)
  for (const role of ["ADMIN", "OWNER"] as const) {
    const admin = familyView({ ...viewer, role, admin: true }, { tree, revision: 5 })
    assert.equal(admin.tree.people[6].birth, "1997")
    assert.equal(admin.tree.people[6].email, "anggota@example.org")
    assert.deepEqual(treeSchema.parse(admin.tree), tree)
  }
})
