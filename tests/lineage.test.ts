import assert from "node:assert/strict"
import { test } from "node:test"
import { blank, personSchema, treeSchema } from "../features/family/data/family-validation"
import { diffPerson } from "../features/family/data/operation-validation"
import { applyOperation } from "../features/family/services/operations"
import { explainConnection, linkPerson } from "../features/family/services/graph"
import { arrange, sharedPositions } from "../features/family/services/layout"
import { birthRanks, memorialName } from "../features/family/services/lineage"
import { example } from "./example"

test("Rapikan mengurutkan nomor manual sebelum anak tanpa nomor, termasuk dengan satu orang tua", () => {
  const tree = structuredClone(example)
  const [a,b,c] = tree.people.slice(6,9)
  a.birth = b.birth = c.birth = ""
  c.birthOrder = "1"
  a.position = { x: -500, y: 400 }
  const reset = applyOperation(tree, { type: "reset-layout", moves: [
    { personId: a.id, before: a.position, after: null },
  ] }, 1)
  const positions = arrange(reset.tree).positions
  assert.ok(positions.get(c.id)!.x < positions.get(a.id)!.x)
  assert.deepEqual(applyOperation(reset.tree, reset.inverse!, 2).tree, tree)
  tree.relations = tree.relations.filter(r => r.from !== "4" || r.type !== "birth")
  b.birthOrder = "2"
  const single = arrange(tree).positions
  assert.ok(single.get(c.id)!.x < single.get(b.id)!.x && single.get(b.id)!.x < single.get(a.id)!.x)
  assert.equal(birthRanks(tree).get(a.id)?.order, 0)
})

test("Urutan anak tetap dari kiri ke kanan saat keluarga pasangan terhubung lebih dulu", async () => {
  let tree = structuredClone(example)
  for (const [i,p] of tree.people.slice(6,9).entries()) {
    p.birthOrder = String(3-i)
    tree = linkPerson(tree, { ...blank, id: `p${i}`, name: "Pasangan", birth: "2001" }, p.id, "partner", "birth", "")
    tree = linkPerson(tree, { ...blank, id: `m${i}`, name: "Mertua" }, `p${i}`, "parent", "birth", "")
    tree = linkPerson(tree, { ...blank, id: `n${i}`, name: "Ibu mertua" }, `m${i}`, "partner", "birth", "")
    tree.relations.push({ from: `n${i}`, to: `p${i}`, type: "birth" })
  }
  tree.relations.reverse()
  const plan = arrange(tree)
  for (const pos of [plan.positions, await sharedPositions(tree, plan)]) {
    assert.ok(pos.get("9")!.x < pos.get("8")!.x && pos.get("8")!.x < pos.get("7")!.x)
  }
})

test("Urutan per pasangan mengikuti kelahiran, termasuk anak wafat, tanpa anak angkat/tiri", () => {
  const tree = structuredClone(example)
  tree.relations.reverse()
  tree.people[6].deceased = true
  const second = linkPerson(tree, { ...blank, id: "a", name: "A" }, "3", "partner", "birth", "")
  const next = linkPerson(second, { ...blank, id: "b", name: "B", birth: "2010" }, "3", "child", "birth", "a")
  const other = linkPerson(next, { ...blank, id: "c", name: "C", birth: "1996" }, "3", "child", "adopt", "4")
  const ranks = birthRanks(other)
  assert.deepEqual(["7", "8", "9", "b", "c"].map(id => ranks.get(id)?.order), [1, 2, 3, 1, 0])
  const { positions } = arrange(other)
  assert.ok(positions.get("7")!.x < positions.get("8")!.x && positions.get("8")!.x < positions.get("9")!.x)
  other.relations = other.relations.filter(r => r.from !== "a" || r.to !== "b")
  assert.equal(birthRanks(other).get("b")?.order, 0)
})

test("Tanggal ambigu tidak ditebak dan urutan manual digunakan untuk sapaan saudara orang tua", () => {
  const tree = structuredClone(example)
  const [a, b, c] = tree.people.slice(6, 9)
  a.birth = "2000-01-01"
  b.birth = "2000"
  c.birth = "2000-02-01"
  const ranks = birthRanks(tree)
  assert.deepEqual([a,b,c].map(p => ranks.get(p.id)?.order), [0,0,0])
  const father = tree.people[2], aunt = tree.people[5]
  aunt.birth = father.birth
  assert.equal(explainConnection(tree, "8", "6")?.options?.Sunda.length, 0)
  father.birthOrder = "2"
  aunt.birthOrder = "1"
  assert.equal(explainConnection(tree, "8", "6")?.options?.Sunda[0], "Uwa Rina")
  aunt.birthOrder = "2"
  assert.match(birthRanks(tree).get("6")!.warning, /Nomor/)
  aunt.birthOrder = "1"
  aunt.birth = "1979"
  assert.match(birthRanks(tree).get("6")!.warning, /tanggal lahir/)
})

test("Nasab hanya dari ayah kandung, nama manual tidak memerlukan profil dan bisa diurungkan", () => {
  const tree = structuredClone(example)
  const p = tree.people[6]
  p.deceased = true
  assert.equal(memorialName(tree, p), "Almh. Alya Pratama binti Budi Pratama")
  tree.relations.find(r => r.from === "3" && r.to === p.id)!.type = "step"
  assert.equal(memorialName(tree, p), "Almh. Alya Pratama")
  const changes = diffPerson(p, { ...p, birthOrder: "5", lineage: "manual", fatherName: "Abdullah" })
  const saved = applyOperation(tree, { type: "update-person", personId: p.id, changes }, 1)
  const updated = saved.tree.people[6]
  assert.equal(memorialName(saved.tree, updated), "Almh. Alya Pratama binti Abdullah")
  assert.equal(memorialName(saved.tree, { ...updated, gender: "M" }), "Alm. Alya Pratama bin Abdullah")
  assert.equal(memorialName(saved.tree, { ...updated, name: "Alya binti Abdullah" }), "Almh. Alya binti Abdullah")
  assert.equal(memorialName(saved.tree, { ...updated, lineage: "none" }), "Almh. Alya Pratama")
  assert.equal(memorialName(saved.tree, { ...updated, gender: "" }), p.name)
  assert.deepEqual(applyOperation(saved.tree, saved.inverse!, 2).tree, tree)
})

test("Cadangan lama mendapat nilai awal dan urutan manual harus positif", () => {
  const old = { ...example.people[0], birthOrder: undefined, lineage: undefined, fatherName: undefined }
  assert.deepEqual(treeSchema.parse({ ...example, people: [old], relations: [] }).people[0], example.people[0])
  assert.equal(personSchema.safeParse({ ...old, birthOrder: "0" }).success, false)
  assert.equal(personSchema.safeParse({ ...old, lineage: "manual" }).success, false)
})
