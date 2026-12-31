import { strict as assert } from "node:assert"
import { test } from "node:test"
import { blank, type Relation, type Tree } from "../features/family/data/family-validation"
import { branchIndex } from "../features/family/services/branches"
import { connection, explainConnection, linkPerson } from "../features/family/services/graph"
import { arrange, visibleBranches } from "../features/family/services/layout"
import { example } from "./example"

function extend(relations: Relation[]): Tree {
  const people = new Map(example.people.map(p => [p.id, p]))
  for (const r of relations) for (const id of [r.from, r.to]) {
    if (!people.has(id)) people.set(id, { ...blank, id, name: id })
  }
  return { ...example, people: [...people.values()], relations: [...example.relations, ...relations] }
}

test("Sudut pandang, pihak orang tua, dan hubungan karena pernikahan", () => {
  const tree = extend([{ from: "13", to: "4", type: "birth" }])
  for (const [a, b, title] of [
    ["8", "6", "Bibi"], ["6", "8", "Keponakan"], ["8", "5", "Paman karena pernikahan"],
    ["4", "5", "Biras"], ["1", "13", "Besan"], ["4", "1", "Mertua"], ["1", "4", "Menantu"],
    ["3", "5", "Adik ipar"], ["4", "6", "Adik ipar"], ["3", "4", "Istri"], ["4", "3", "Suami"],
    ["8", "1", "Kakek"], ["1", "8", "Cucu"], ["8", "7", "Kakak kandung"],
  ]) assert.equal(connection(tree, a, b)?.title, title, `${a} → ${b}`)
  assert.match(explainConnection(tree, "8", "11")!.description, /dari pihak ayah/)
  assert.match(explainConnection(tree, "11", "8")!.description, /dari pihak ibu/)
})

test("Jarak ke leluhur membedakan sepupu lintas generasi dan keturunan langsung", () => {
  const tree = extend([
    { from: "8", to: "a", type: "birth" }, { from: "10", to: "b", type: "birth" },
    { from: "a", to: "c", type: "birth" }, { from: "b", to: "d", type: "birth" },
  ])
  for (const [a, b, title] of [
    ["a", "b", "Sepupu tingkat 2"], ["c", "d", "Sepupu tingkat 3"],
    ["a", "10", "Sepupu ayah"], ["10", "a", "Anak sepupu"], ["a", "6", "Adik kakek"],
    ["a", "1", "Kakek buyut"], ["1", "a", "Cicit"], ["1", "c", "Piut"],
  ]) assert.equal(connection(tree, a, b)?.title, title, `${a} → ${b}`)
  assert.equal(connection(tree, "a", "a"), null)
  assert.equal(connection(tree, "a", "tidak-ada"), null)
})

test("Data belum lengkap tidak dianggap bukti beda ibu atau urutan lahir", () => {
  const tree = extend([{ from: "3", to: "a", type: "birth" }])
  const person = tree.people.at(-1)!
  person.birth = "2000-05-01"
  assert.equal(connection(tree, "8", "a")?.title, "Saudara")
  tree.relations.push({ from: "6", to: "a", type: "birth" })
  assert.equal(connection(tree, "8", "a")?.title, "Saudara seayah")
  person.birth = ""
  assert.equal(connection(tree, "a", "8")?.title, "Saudara seayah")
})

test("Sapaan ulang tahun mengikuti hubungan pengirim, urutan saudara orang tua dan pasangan", () => {
  const tree = structuredClone(example)
  const salute = (from: string, to: string, language: "Indonesia" | "Sunda" | "Jawa" = "Indonesia") =>
    explainConnection(tree, from, to)?.options?.[language][0] ?? ""
  assert.equal(salute("8", "3"), "Ayah")
  assert.equal(salute("8", "2"), "Nenek")
  assert.equal(salute("8", "6"), "Tante Rina")
  assert.equal(salute("8", "5"), "Om Agus")
  assert.equal(salute("10", "3", "Sunda"), "Uwa Budi")
  assert.equal(salute("10", "4", "Sunda"), "Uwa Dewi")
  assert.equal(salute("10", "4", "Jawa"), "Bude Dewi")
  assert.equal(salute("8", "6", "Jawa"), "Bulik Rina")
  assert.equal(salute("8", "6", "Sunda"), "Bibi Rina")
  assert.equal(salute("8", "7"), "Kak Alya")
  assert.equal(salute("8", "9"), "Dek Nadia")
  assert.equal(salute("8", "10"), "Kak Dimas")
  assert.equal(salute("10", "8"), "Dek Raka")
  tree.people[4].birth = "1969"
  assert.equal(salute("8", "5"), "Om Agus")
  tree.people[5].birth = ""
  assert.equal(salute("8", "5", "Sunda"), "")
  assert.equal(salute("8", "5"), "Om Agus")
  tree.people[7].birth = "1999-05-20"
  assert.equal(salute("10", "8"), "Raka")
  tree.people[6].nickname = "Kak Alya"
  assert.equal(salute("8", "7"), "Kak Alya")
})

test("Sapaan saudara nenek dan pasangannya memakai urutan generasi nenek", () => {
  const tree = extend([
    { from: "2", to: "a", type: "sibling" },
    { from: "a", to: "b", type: "partner" },
    { from: "a", to: "c", type: "birth" },
    { from: "8", to: "d", type: "birth" },
  ])
  const [a,b,c] = tree.people.slice(-4)
  Object.assign(a, { name: "Aminah", gender: "F", birth: "1940" })
  Object.assign(b, { name: "Dedi", gender: "M", birth: "1951" })
  Object.assign(c, { name: "Hani", gender: "F", birth: "1975" })
  const kin = (id: string) => explainConnection(tree, "8", id)!
  assert.equal(kin("a").title, "Kakak nenek")
  assert.equal(kin("a").options?.Sunda[0], "Nini Aminah")
  assert.equal(kin("a").options?.Jawa[0], "Mbah De Aminah")
  assert.equal(kin("b").title, "Pasangan kakak nenek")
  assert.equal(kin("b").options?.Jawa[0], "Mbah De Dedi")
  assert.equal(kin("b").options?.Sunda[0], "Aki Dedi")
  assert.equal(kin("c").options?.Sunda[0], "Bibi Hani")
  assert.equal(explainConnection(tree, "d", "a")?.options?.Sunda[0], "Uyut Aminah")
  a.birth = "1952"
  assert.equal(kin("a").title, "Adik nenek")
  assert.equal(kin("a").options?.Jawa[0], "Mbah Lik Aminah")
  a.birth = ""
  assert.equal(kin("a").title, "Saudara nenek")
  assert.equal(kin("a").options?.Jawa[0], "Mbah Aminah")
  assert.equal(kin("a").options?.Indonesia[0], "Nenek Aminah")
})

test("Sepupu jauh mengikuti usia sendiri, termasuk ketika urutan orang tua berlawanan", () => {
  const tree = extend([
    { from: "8", to: "a", type: "birth" }, { from: "10", to: "b", type: "birth" },
    { from: "a", to: "c", type: "birth" }, { from: "b", to: "d", type: "birth" },
  ])
  const [a,b,c,d] = tree.people.slice(-4)
  Object.assign(a, { nickname: "Ayu", gender: "F", birth: "2020" })
  Object.assign(b, { nickname: "Toni", gender: "M", birth: "2021" })
  const salute = (from: string, to: string) => explainConnection(tree, from, to)?.options
  assert.equal(salute("a","b")?.Sunda[0], "Adi Toni")
  assert.equal(salute("b","a")?.Jawa[0], "Mbak Ayu")
  assert.equal(salute("a","10")?.Sunda[0], "Uwa Dimas")
  assert.equal(salute("10","a")?.Indonesia[0], "Dek Ayu")
  assert.equal(salute("8","d")?.Indonesia[0], "d")
  c.birth = "2040"
  d.birth = "2041"
  assert.equal(salute("c","d")?.Jawa[0], "Dik d")
  b.birth = ""
  assert.equal(salute("a","b")?.Sunda[0], "Toni")
})

test("Saudara eksplisit, mantan pasangan, angkat dan tiri tidak berubah menjadi hubungan darah", () => {
  const tree = extend([
    { from: "4", to: "a", type: "sibling" }, { from: "a", to: "b", type: "birth" },
    { from: "3", to: "c", type: "former" }, { from: "c", to: "d", type: "adopt" },
    { from: "3", to: "e", type: "step" },
  ])
  assert.equal(connection(tree, "8", "b")?.title, "Sepupu")
  assert.equal(connection(tree, "8", "e")?.title, "Saudara tiri")
  assert.equal(connection(tree, "3", "d")?.title, "Anak angkat dari mantan pasangan")
})

test("Fokus membatasi pasangan, merangkum keturunan, dan tidak mengubah posisi pohon asli", () => {
  const other = linkPerson(example, { ...blank, id: "13", name: "Sari" }, "3", "former", "birth", "")
  const tree = linkPerson(other, { ...blank, id: "14", name: "Ayu" }, "3", "child", "adopt", "13")
  const index = branchIndex(tree)
  const branch = (id: string) => index.project(index.choices.get(id)!)
  assert.deepEqual(branch("3:4").people.map(p => p.id), ["3", "4", "7", "8", "9"])
  assert.deepEqual(branch("13:3").people.map(p => p.id), ["3", "13", "14"])
  assert.equal(branch("3").people.length, 7)
  assert.equal(branch("1:2").people.length, 14)
  assert.equal(visibleBranches(arrange(branch("3:4")), new Set(), 1).size, 3)
  const single = extend([{ from: "7", to: "a", type: "birth" }, { from: "7", to: "b", type: "partner" },
    { from: "b", to: "c", type: "birth" }, { from: "d", to: "b", type: "birth" }])
  single.people = single.people.map(p => ({ ...p, position: { x: 400, y: 100 } }))
  const scope = branchIndex(single)
  const view = scope.project(scope.choices.get("3:4")!)
  assert.deepEqual(view.people.map(p => p.id), ["3", "4", "7", "8", "9", "a", "b"])
  assert.ok(view.people.every(p => !p.position))
  assert.ok(single.people.every(p => p.position?.x === 400))
})
