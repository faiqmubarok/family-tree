import { strict as assert } from "node:assert"
import { test } from "node:test"
import { example } from "./example"
import { blank, type Person } from "../features/family/data/family-validation"
import { branchIndex } from "../features/family/services/branches"
import { birthdays, greeting, whatsappLink } from "../features/family/services/contact"
import { completeness, directoryIndex, emptyFilters } from "../features/family/services/directory"
import { likelyDuplicates, nameCandidates } from "../features/family/services/duplicates"
import { linkPerson } from "../features/family/services/graph"
import { arrange } from "../features/family/services/layout"

test("Ulang tahun melewati pergantian tahun, batas 7 hari, dan 29 Februari", () => {
  const people = ["1990-12-30", "1997-01-01", "2000-01-06", "2000-01-07", "2000-02-29", "2010"]
    .map((birth, i) => ({ ...blank, birth, id: String(i) }))
  people.push({ ...people[0], id: "wafat", deceased: true })
  const { calendar, count, upcoming } = birthdays(people, "2026-12-30")
  assert.equal(calendar.length, 5)
  assert.equal(count, 1)
  assert.deepEqual(upcoming.map(b => [b.days, b.age]), [[0, 36], [2, 30], [7, 27]])
  assert.equal(birthdays(people, "2027-02-28").upcoming.length, 0)
  assert.equal(birthdays(people, "2028-02-28").upcoming[0].age, 28)
})

test("Tautan WhatsApp memakai nomor internasional dan menjaga karakter ucapan", () => {
  const person = { ...blank, name: "A & B", phone: "0812 3456 7890" }
  assert.equal(whatsappLink(person), "https://wa.me/6281234567890")
  const message = greeting(`Uwa ${person.name}`)
  const url = new URL(whatsappLink(person, message)!)
  assert.equal(url.searchParams.get("text"), message)
  assert.match(message, /^Selamat ulang tahun, Uwa A & B!/)
  assert.match(greeting(), /^Selamat ulang tahun!/)
  assert.equal(whatsappLink({ ...person, deceased: true }), undefined)
  assert.equal(whatsappLink({ ...person, phone: "salah" }), undefined)
})

test("Kategori kelengkapan dan hasil daftar admin selalu mengacu pada anggota yang sama", () => {
  const tree = structuredClone(example)
  tree.people[0].city = ""
  tree.people.push({ ...blank, id: "baru", name: "Baru" })
  const plan = arrange(tree)
  const branches = branchIndex(tree)
  const index = directoryIndex(tree, plan, branches, "2026-12-30", true)
  const categories = completeness(tree)
  assert.equal(categories.find(c => c.value === "city")?.total, 12)
  assert.equal(categories.find(c => c.value === "death")?.total, 1)
  assert.equal(categories.find(c => c.value === "birth")?.filled, 0)
  for (const { value, missing } of categories) {
    const result = index.select({ ...emptyFilters, missing: value }, "", "az")
    assert.deepEqual(new Set(result.map(r => r.person.id)), missing)
  }
  assert.deepEqual(index.select({ ...emptyFilters, missing: "relations" }, "", "az").map(r => r.person.id), ["baru"])
  const viewer = directoryIndex(tree, plan, branches, "2026-12-30", false)
  assert.equal(viewer.options.missing.length, 0)
  assert.equal(viewer.select({ ...emptyFilters, missing: "city" }, "", "az").length, 13)
})

test("Filter gabungan menghitung usia sebelum ulang tahun, generasi pohon penuh dan cabang", () => {
  const tree = structuredClone(example)
  tree.people[6].birth = "1995-12-31"
  tree.people[6].city = "BANDUNG"
  const index = directoryIndex(tree, arrange(tree), branchIndex(tree), "2026-12-30", true)
  const filters = { ...emptyFilters, branch: "3:4", generation: "3", status: "living", city: "bandung", age: "18–30 tahun", gender: "F" }
  assert.deepEqual(index.select(filters, "", "young").map(r => r.person.id), ["9", "7"])
  assert.deepEqual(index.select(filters, "Alya", "old").map(r => r.age), [30])
  assert.equal(index.select({ ...filters, branch: "5:6" }, "", "az").length, 0)
  assert.equal(index.select(emptyFilters, "", "old")[0].age, 79)
})

test("Nama sama atau mirip hanya dikonfirmasi dengan bukti tambahan yang terisi", () => {
  const tree = structuredClone(example)
  const existing = tree.people[6]
  existing.name = "Muhammad Rizky"
  existing.birth = "1997-05-23"
  existing.phone = "+6281234567890"
  tree.people.push({ ...blank, id: "lain", name: existing.name })
  function check(fields: Partial<Person>, anchor = "") {
    const input = { ...blank, id: "baru", name: " muhammad  RIZKY ", ...fields }
    return likelyDuplicates(nameCandidates(tree, input.name), input, linkPerson(tree, input, anchor, "child", "birth", ""))
      .map(item => item.person.id)
  }
  assert.equal(nameCandidates(tree, "Muhammad Rizky").length, 2)
  assert.deepEqual(check({}), [])
  assert.deepEqual(check({ birth: "1997" }), [])
  assert.deepEqual(check({ birth: "2008" }, "3"), [])
  assert.deepEqual(check({ birth: existing.birth }), ["7"])
  assert.deepEqual(check({ phone: "081234567890" }), ["7"])
  assert.deepEqual(check({}, "3"), ["7"])
  assert.deepEqual(check({}, "6"), [])
  for (const name of ["Muhamad Rizky", "M. Rizky", "Muhammad Rizki"]) {
    assert.deepEqual(check({ name, birth: existing.birth }), [])
    assert.deepEqual(check({ name, birth: existing.birth }, "4"), ["7"])
  }
})
