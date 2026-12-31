import assert from "node:assert/strict"
import { chromium, type Page, type WebSocketRoute } from "playwright"
import sharp from "sharp"
import type { Snapshot } from "../features/family/data/family-validation"

const origin = "http://127.0.0.1:3127"
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
const snapshot = async (): Promise<Snapshot> => (await (await fetch(`${origin}/api/family?id=family`)).json()).data
const changed = (p: Page) => p.waitForResponse(r => r.url().endsWith("/api/family") && r.request().method() === "PATCH")
async function add(p: Page, name: string) {
  await button(p, "Tambah anggota").click()
  await p.locator("#name").fill(name)
}
async function save(p: Page, status = 200) {
  const [response] = await Promise.all([changed(p), button(p, "Simpan anggota").click()])
  assert.equal(response.status(), status)
  assert.equal("tree" in response.request().postDataJSON(), false)
  if (status === 200) await p.locator("#name").waitFor({ state: "hidden" })
}
async function run() {
  const start = await snapshot()
  assert.equal(start.tree.title, "Uji Fiktif")
  const browser = await chromium.launch()
  const contexts = await Promise.all([browser.newContext(), browser.newContext()])
  const [a, b] = await Promise.all(contexts.map(context => context.newPage()))
  const errors: Error[] = []
  for (const page of [a, b]) page.on("pageerror", error => errors.push(error))
  const suffix = String(start.revision)
  const ahmad = `Ahmad ${suffix}`
  const budi = `Budi ${suffix}`
  const focus = (p: Page) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")))
  const refreshed = (p: Page) => p.waitForResponse(r => r.url().includes("/api/family?id="))
  let online = true
  let socket: WebSocketRoute | undefined
  let checks = 0
  let reads = 0
  let uploads = 0
  let joins = 0
  b.on("request", r => {
    if (r.url().includes("/api/family/revision")) checks++
    if (r.url().includes("/api/family?id=")) reads++
    if (r.method() === "POST" && r.url().endsWith("/api/photo")) uploads++
  })
  // Percepat hanya interval polling. Simulasikan server Phoenix tanpa menghubungi Supabase.
  await b.addInitScript(() => {
    window.setInterval = new Proxy(window.setInterval, {
      apply(target, self, args) {
        if (args[1] === 60000) args[1] = 800
        return Reflect.apply(target, self, args)
      },
    })
  })
  await b.route("**/api/realtime/token", route => online ? route.fulfill({ json: {
    success: true, data: { token: "ticket", exp: Math.floor(Date.now() / 1000) + 300, publishableKey: "test" },
  } }) : route.fulfill({ status: 503, json: { success: false } }))
  await b.routeWebSocket(/supabase\.co/, ws => {
    socket = ws
    ws.onMessage(raw => {
      const [join, ref, topic, event, payload] = JSON.parse(raw.toString())
      if (event === "phx_join") {
        joins++
        assert.equal(topic, "realtime:family:family")
        assert.equal(payload.config.private, true)
        assert.equal(payload.access_token, "ticket")
      }
      ws.send(JSON.stringify([join, ref, topic, "phx_reply", { status: "ok", response: {} }]))
    })
  })
  const broadcast = (revision: number) => socket?.send(JSON.stringify([null, null, "realtime:family:family", "broadcast",
    { type: "broadcast", event: "family-updated", payload: { revision } }]))
  try {
    for (const p of [a, b]) {
      p.setDefaultTimeout(12000)
      await p.goto(origin)
    }
    await a.getByText("Sinkronisasi otomatis setiap 60 detik", { exact: true }).waitFor({ state: "attached" })
    assert.deepEqual(errors, [])
    await Promise.all([add(a, ahmad), add(b, budi)])
    await save(a)
    await save(b)
    const both = await snapshot()
    assert.equal(both.revision, start.revision + 2)
    assert.ok(both.tree.people.some(p => p.name === ahmad))
    assert.ok(both.tree.people.some(p => p.name === budi))
    await Promise.all([refreshed(a), focus(a)])
    assert.ok(socket)
    assert.equal(joins, 1)
    broadcast(both.revision)
    broadcast(start.revision)
    await Promise.all([changed(a), button(a, "Urungkan").click()])
    const undone = await snapshot()
    assert.ok(!undone.tree.people.some(p => p.name === ahmad))
    assert.ok(undone.tree.people.some(p => p.name === budi))
    const syncUndo = refreshed(b)
    for (let i = 0; i < 6; i++) broadcast(undone.revision)
    await syncUndo
    assert.equal(reads, 1)
    await Promise.all([changed(a), button(a, "Ulangi").click()])
    const syncRedo = refreshed(b)
    broadcast(undone.revision + 1)
    await syncRedo
    for (const [p, city] of [[a, "Bandung"], [b, "Jakarta"]] as const) {
      await p.locator('[aria-label="Daftar"]').click()
      await button(p, `Edit ${ahmad}`).click()
      await p.locator("#city").fill(city)
    }
    const buffer = await sharp({ create: { width: 90, height: 80, channels: 3, background: "green" } }).png().toBuffer()
    await b.locator('input[type="file"]').setInputFiles({ name: "uji.png", mimeType: "image/png", buffer })
    await b.locator("#work").fill("Guru")
    await save(a)
    await b.setViewportSize({ width: 360, height: 740 })
    await b.emulateMedia({ colorScheme: "dark" })
    await save(b, 409)
    const conflict = b.getByRole("dialog", { name: "Data anggota telah diperbarui" })
    await conflict.waitFor()
    assert.ok(await conflict.evaluate(el => el.scrollWidth <= el.clientWidth))
    await button(b, "Batal").click()
    assert.equal(await b.locator("#city").inputValue(), "Jakarta")
    await save(b, 409)
    await b.getByRole("radio", { name: /Perubahan Anda/ }).press("Space")
    await Promise.all([changed(b), button(b, "Simpan pilihan").click()])
    const edited = (await snapshot()).tree.people.find(p => p.name === ahmad)
    assert.equal(edited?.city, "Jakarta")
    assert.equal(edited.work, "Guru")
    assert.ok(edited.photo)
    assert.equal(uploads, 1)
    await b.setViewportSize({ width: 1280, height: 720 })
    await add(a, `Draf ${suffix}`)
    await a.locator("#nickname").fill("Didi")
    await a.locator('input[type="file"]').setInputFiles({ name: "uji.png", mimeType: "image/png", buffer })
    await button(a, "Atur foto").click()
    await a.getByRole("slider").press("ArrowRight")
    await button(a, "Terapkan").click()
    await add(b, `Kerabat ${suffix}`)
    await save(b)
    await Promise.all([refreshed(a), focus(a)])
    assert.equal(await a.locator("#nickname").inputValue(), "Didi")
    await button(a, "Atur foto").click()
    assert.equal(await a.getByRole("slider").inputValue(), "1.01")
    await button(a, "Terapkan").click()
    online = false
    await socket.close({ code: 1011 })
    await b.getByText("Menyambungkan kembali…", { exact: true }).waitFor({ state: "attached" })
    await Promise.all([refreshed(b), save(a)])
    assert.ok((await snapshot()).tree.people.find(p => p.name === `Draf ${suffix}`)?.photo)
    online = true
    await b.getByText("Menyambungkan kembali…", { exact: true }).waitFor({ state: "detached" })
    const count = checks
    await b.waitForTimeout(1800)
    assert.equal(checks, count)
    assert.equal(joins, 2)
    await button(a, `Edit ${budi}`).click()
    await a.locator("#nickname").fill("Budi kecil")
    const beforeDelete = await snapshot()
    const person = beforeDelete.tree.people.find(p => p.name === budi)
    const deletion = await b.request.patch(`${origin}/api/family`, {
      headers: { "x-akar": "1" }, data: { id: "family", revision: beforeDelete.revision,
        operation: { type: "delete-person", person, relations: [] } },
    })
    assert.equal(deletion.status(), 200)
    await Promise.all([refreshed(a), focus(a)])
    await save(a, 409)
    assert.equal(await a.locator("#nickname").inputValue(), "Budi kecil")
    // Tab lain dalam konteks login yang sama mengakhiri sesi.
    const tab = await b.context().newPage()
    await tab.goto(`${origin}/api/family/revision?id=family`)
    let closed = false
    socket.onClose(() => { closed = true })
    await b.route(origin, route => route.fulfill({ contentType: "text/html", body: "Keluar" }))
    await tab.evaluate(() => {
      const sessions = new BroadcastChannel("akar-session")
      sessions.postMessage("logout")
      sessions.close()
    })
    await b.getByText("Keluar", { exact: true }).waitFor()
    assert.equal(closed, true)
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
void run()
