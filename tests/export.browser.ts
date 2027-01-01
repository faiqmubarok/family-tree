import assert from "node:assert/strict"
import { readFile, readdir } from "node:fs/promises"
import { build } from "esbuild"
import { chromium } from "playwright"
import { PDFDocument } from "pdf-lib"
import { unzipSync } from "fflate"
import sharp from "sharp"

// Pasang dialog asli pada React Flow fiktif. Semua permintaan ditangani di memori.
async function run() {
  const bundle = await build({
    write: false, bundle: true, platform: "browser", jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' },
    stdin: { loader: "tsx", resolveDir: process.cwd(), contents: `
      import { createRoot } from "react-dom/client"
      import { ReactFlowProvider } from "@xyflow/react"
      import { Dialog, DialogContent, DialogTitle } from "./components/ui/dialog"
      import ExportDialog from "./features/family/components/export-dialog"
      import { example } from "./tests/example"
      import { arrange } from "./features/family/services/layout"
      import { Toaster } from "sonner"
      example.people[0].photo = example.people[1].photo = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
      example.people[2].photo = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
      const nodes = [...arrange(example).positions].map(([id, position]) => ({ id, position, data: {} }))
      example.people[0].position = { x: -24000, y: 0 }
      createRoot(document.getElementById("root")).render(<ReactFlowProvider initialNodes={nodes}>
        <Toaster /><Dialog open><DialogContent className="popup"><DialogTitle>Ekspor silsilah</DialogTitle>
          <ExportDialog tree={example} close={() => {}} />
        </DialogContent></Dialog>
      </ReactFlowProvider>)
    ` },
  })
  const dir = ".next/static/chunks"
  const css = (await readdir(dir)).filter(file => file.endsWith(".css"))
  const styles = (await Promise.all(css.map(file => readFile(`${dir}/${file}`, "utf8")))).join("\n")
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const errors: Error[] = []
    page.on("pageerror", e => errors.push(e))
    page.setDefaultTimeout(12000)
    const photo = await sharp({ create: { width: 256, height: 256, channels: 3, background: "#e96582" } }).webp().toBuffer()
    let requests = 0
    await page.route("**/*", route => {
      const url = new URL(route.request().url())
      if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: '<!doctype html><div id="root"></div>' })
      if (url.pathname === "/api/photo") {
        requests++
        return route.fulfill(url.search.includes("bbbb") ? { status: 404 } : { contentType: "image/webp", body: photo })
      }
      if (/^\/PlusJakartaSans-(Bold|Regular)\.ttf$/.test(url.pathname)) return route.fulfill({ path: `public${url.pathname}` })
      return route.abort()
    })
    await page.goto("https://fixture.test/")
    await page.addStyleTag({ content: styles })
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    const button = (name: string) => page.getByRole("button", { name, exact: true })
    async function download(ext: string) {
      const [file] = await Promise.all([page.waitForEvent("download"), button(`Unduh ${ext}`).click()])
      assert.ok(file.suggestedFilename().endsWith(`.${ext.toLowerCase()}`))
      if (process.env.EXPORT_TEST_DIR) await file.saveAs(`${process.env.EXPORT_TEST_DIR}/${file.suggestedFilename()}`)
      return readFile(await file.path())
    }
    await button("Pratinjau").click()
    await page.locator("canvas").waitFor()
    if (process.env.EXPORT_TEST_DIR) await page.screenshot({ path: `${process.env.EXPORT_TEST_DIR}/dialog.png` })
    assert.equal((await PDFDocument.load(await download("PDF"))).getPageCount(), 1)
    assert.equal(requests, 2)
    await button("Kembali").click()
    await page.getByText("Sertakan foto").click()
    await page.getByRole("radio", { name: /PDF Cetak/ }).check()
    const pdf = await PDFDocument.load(await download("PDF"))
    assert.ok(pdf.getPageCount() > 1)
    await page.setViewportSize({ width: 375, height: 740 })
    await page.locator("html").evaluate(el => el.classList.add("dark"))
    await page.getByRole("radio", { name: /Gambar PNG HD/ }).check()
    await page.selectOption("#export-scale", "3")
    const image = await sharp(await download("PNG")).metadata()
    assert.equal(image.format, "png")
    await page.getByText(`${image.width} × ${image.height} px`).waitFor()
    await page.selectOption("#export-scope", "all")
    await button("Unduh ZIP").waitFor()
    await button("Pratinjau").click()
    await button("Perbesar pratinjau").click()
    await page.getByRole("slider").press("Home")
    await button("Berikutnya").click()
    assert.ok(await page.getByRole("dialog").evaluate(el => el.scrollWidth <= el.clientWidth))
    if (process.env.EXPORT_TEST_DIR) await page.screenshot({ path: `${process.env.EXPORT_TEST_DIR}/mobile.png` })
    const files = Object.values(unzipSync(await download("ZIP")))
    assert.ok(files.length >= 2)
    for (const bytes of files) assert.equal((await sharp(bytes).metadata()).format, "png")
    assert.equal(requests, 2)
    assert.deepEqual(errors, [])
    console.log(`PDF digital, PDF cetak (${pdf.getPageCount()} halaman), PNG ${image.width} × ${image.height}, ZIP (${files.length} PNG) lulus.`)
  } finally {
    await browser.close()
  }
}
void run()
