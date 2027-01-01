import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { PDFDocument, PDFName } from "pdf-lib"
import { example } from "./example"
import { blank, type Tree } from "../features/family/data/family-validation"
import { digitalSize, layout, snapshot, type Options } from "../features/family/services/export/layout"
import { paginate, paper, safeSize } from "../features/family/services/export/pagination"
import { renderPdf } from "../features/family/services/export/pdf"
import { draw } from "../features/family/services/export/draw"

const options: Options = {
  format: "pdf-digital", scope: "all", includeAge: false, includePhotos: false, paperSize: "A4", imageScale: 3,
}

function wide(n: number): Tree {
  const people = Array.from({ length: n }, (_, i) => ({ ...blank, id: String(i), name: `Nama ${i}` }))
  return { title: "Uji", people, relations: people.slice(1).map(p => ({ type: "birth", from: "0", to: p.id })) }
}

test("Ekspor mengikuti posisi negatif dan filter tanpa menyertakan data kontak", async () => {
  const data = await snapshot(example, new Map([["1", { x: -500, y: -70 }], ["2", { x: 40, y: -50 }]]))
  assert.equal(data.layout.nodes.length, 2)
  assert.equal(data.layout.lines.length, 1)
  assert.equal(data.layout.pairs.length, 1)
  assert.equal(data.layout.nodes[0].x, 48)
  assert.equal(data.layout.nodes[1].y, 68)
  assert.ok(!("email" in data.layout.nodes[0]))
  const tree = wide(1)
  tree.people[0].name = "Nama sangat panjang ".repeat(6)
  tree.people[0].birth = "2000"
  const names: string[] = []
  draw({ path() {}, circle() {}, image() { throw Error("Foto nonaktif") }, measure: s => s.length*9,
    text(value, _x, _y, size) {
      if (size === 16) names.push(value)
      assert.notEqual(size, 14)
    } }, (await snapshot(tree)).layout, options)
  assert.equal(names.length, 2)
  assert.ok(names.every(line => line.length * 9 <= 156))
})

test("Pohon lebar: semua anggota dan relasi masuk halaman detail, termasuk hubungan lintas cabang", async () => {
  const tree = wide(326)
  tree.people.push({ ...blank, id: "x", name: "Sendiri" })
  tree.relations.push({ from: "2", to: "312", type: "former" }, { from: "1", to: "310", type: "sibling" },
    { from: "4", to: "306", type: "adopt" }, { from: "3", to: "307", type: "step" })
  const data = { tree, layout: layout(tree) }
  for (const paperSize of ["A4", "A3"] as const) {
    const pages = paginate(data, { ...options, format: "pdf-print", paperSize }, false)
    assert.ok(pages[1].index)
    const details = pages.slice(1).filter(p => !p.index)
    const sets = details.map(p => new Set(p.layout.nodes.map(n => n.id)))
    assert.equal(new Set(sets.flatMap(ids => [...ids])).size, tree.people.length)
    assert.ok(tree.relations.every(r => sets.some(ids => ids.has(r.from) && ids.has(r.to))))
    for (const { layout } of details) {
      assert.ok(layout.width * .625 <= paper[paperSize].width - 56)
      assert.ok(layout.height * .625 <= paper[paperSize].height - 112)
    }
  }
  const images = paginate(data, { ...options, format: "png" }, true)
  assert.ok(images.length > 1)
  assert.ok(images.slice(1).every(s => safeSize(s.layout, 3, true)))
})

test("Batas koordinat PDF dan PNG untuk 5.000 anggota", async () => {
  const data = await snapshot(wide(5000))
  assert.equal(data.layout.nodes.length, 5000)
  assert.ok(digitalSize(data.layout).width <= 14400.00001)
  assert.equal(safeSize(data.layout, 2, false), false)
})

test("Cabang yang muat utuh tidak memisahkan saudara saat cetak A4", async () => {
  const data = await snapshot(example)
  const pages = paginate(data, { ...options, format: "pdf-print" }, false)
  const ids = pages.slice(2).map(page => page.layout.nodes.map(n => n.id))
  assert.deepEqual(ids, [["1", "2", "3", "4", "7", "8", "9"], ["1", "2", "5", "6", "10", "11", "12"]])
})

test("PDF digital 500 anggota berisi font dan teks tanpa bitmap, PDF cetak memakai A4", async () => {
  for (const format of ["pdf-digital", "pdf-print"] as const) {
    const data = await snapshot(format === "pdf-print" ? example : wide(500))
    const config = { ...options, format }
    const sheets = paginate(data, config, false)
    const result = await renderPdf(sheets, config, new Map(), () => {}, new AbortController().signal,
      async weight => new Uint8Array(await readFile(`public/PlusJakartaSans-${weight}.ttf`)).buffer)
    const pdf = await PDFDocument.load(await result.arrayBuffer())
    const page = pdf.getPage(0)
    assert.equal(pdf.getPageCount(), sheets.length)
    assert.ok(page.node.Resources()?.has(PDFName.of("Font")))
    assert.ok(!Buffer.from(await result.arrayBuffer()).includes("/Subtype /Image"))
    if (format === "pdf-print") assert.deepEqual(page.getSize(), paper.A4)
    else {
      assert.equal(pdf.getPageCount(), 1)
      assert.ok(Math.abs(page.getWidth() - 14400) < .001)
    }
  }
})
