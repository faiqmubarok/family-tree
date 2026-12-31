import { test } from "node:test"
import { strict as assert } from "node:assert"
import { example } from "./example"
import { blank, treeSchema, type Tree } from "../features/family/data/family-validation"
import { memberSchema, phoneFields } from "../features/family/data/member-validation"
import { displayDate } from "../features/family/services/dates"
import { connection, linkPerson } from "../features/family/services/graph"
import { arrange, sharedPositions, visibleBranches } from "../features/family/services/layout"

test("Nomor HP nasional dan internasional tersimpan dalam format yang sama", () => {
  const schema = memberSchema()
  const person = example.people[0]
  for (const phone of ["0812 3456 7890", "81234567890", "+62 812-3456-7890"]) {
    const result = schema.parse({ ...person, country: "ID", phone })
    assert.equal(result.phone, "+6281234567890")
    assert.equal("country" in result, false)
  }
  assert.deepEqual(phoneFields("+6581234567"), { country: "SG", phone: "81234567" })
  assert.equal(schema.parse({ ...person, country: "SG", phone: "81234567" }).phone, "+6581234567")
  assert.equal(schema.parse({ ...person, country: "ID" }).phone, "")
  for (const phone of ["abc 081234567890", "1234", "02130000000", "+6581234567", "081234567890 x2"]) {
    const result = schema.safeParse({ ...person, country: "ID", phone })
    assert.equal(result.error?.issues[0].path[0], "phone")
  }
})

test("Edit kolom lain tidak membuang nilai lama pendidikan dan nomor HP", () => {
  const old = { ...example.people[1], phone: "nomor lama", education: "Sarjana Teknik" }
  const edited = { ...old, name: "Nama lengkap" }
  const schema = memberSchema(old.phone)
  assert.deepEqual(schema.parse({ ...edited, ...phoneFields(old.phone) }), edited)
  assert.equal(schema.safeParse({ ...edited, country: "ID", phone: "salah" }).success, false)
})

test("Kelahiran hanya menerima tahun, wafat tetap menerima tanggal lengkap", () => {
  const schema = memberSchema()
  const data = { ...example.people[0], country: "ID", birth: "2000", death: "2000-02-29" }
  assert.equal(displayDate(schema.parse(data).death), "29 Februari 2000")
  assert.equal(displayDate("1942"), "1942")
  assert.equal(displayDate("1998-08-17"), "17 Agustus 1998")
  for (const birth of ["2000-02-29", "1999-04-31", "2001", "1998-13-01", "9999", "0000", "20"]) {
    assert.equal(schema.safeParse({ ...data, birth }).success, false)
  }
  assert.equal(schema.safeParse({ ...data, death: "2000-02-30" }).success, false)
  assert.equal(schema.safeParse({ ...data, death: "9999-01-01" }).success, false)
})

test("Sepupu tetap terhubung meski cabang dilipat dan posisi berubah", () => {
  const plan = arrange(example)
  const branch = plan.groups.get("3")!
  assert.equal(visibleBranches(plan, new Set(), 0).size, 0)
  assert.deepEqual([...visibleBranches(plan, new Set([branch.id]), 0)], ["7", "8", "9"])
  const moved = { ...example, people: example.people.map(p => ({ ...p, position: { x: 12, y: 0 } })) }
  assert.deepEqual(connection(moved, "8", "10"), { title: "Sepupu", ids: ["8", "3", "1", "6", "10"] })
})

test("Tolak orang tua berulang, siklus, dan relasi ke profil yang hilang", () => {
  for (const [from,to] of [["8","1"],["4","7"],["5","7"],["123","1"],["1","1"]]) {
    const relations = [...example.relations, { type: "birth", from, to }]
    assert.equal(treeSchema.safeParse({ ...example, relations }).success, false)
  }
})

test("Beberapa pasangan, anak angkat dan orang tua tunggal tetap menghasilkan satu profil per orang", async () => {
  const second = linkPerson(example, { ...blank, id: "13", name: "Anisa" }, "3", "former", "birth", "")
  const child = linkPerson(second, { ...blank, id: "14", name: "Adi" }, "13", "child", "adopt", "")
  const tree = treeSchema.parse(linkPerson(child, child.people.at(-1)!, "5", "child", "step", ""))
  const plan = arrange(tree)
  assert.equal(plan.groups.get("3")!.members.length, 3)
  assert.equal(plan.shared, true)
  const points = await sharedPositions(tree, plan)
  assert.equal(points.size, 14)
  assert.equal(connection(tree, "13", "14")?.title, "Anak angkat")
  assert.equal(connection(tree, "14", "5")?.title, "Ayah tiri")
})

test("500 anggota: semua generasi terlihat sampai pengguna memilih filter tiga generasi", () => {
  const large: Tree = { title: "Uji", people: [], relations: [] }
  for (let i = 1; i <= 500; i++) {
    large.people.push({ ...blank, id: `${i}`, name: `Anggota ${i}` })
    if (i > 1) large.relations.push({ type: "birth", from: `${Math.floor(i/2)}`, to: `${i}` })
  }
  const plan = arrange(treeSchema.parse(large))
  assert.equal(plan.positions.size, 500)
  assert.equal(visibleBranches(plan, new Set(), 0).size, 0)
  assert.equal(visibleBranches(plan, new Set(), 3).size, 493)
  assert.equal(connection(large,"1","500")?.ids.length, 9)
})
