import { strict as assert } from "node:assert"
import { test } from "node:test"
import { setImmediate } from "node:timers/promises"
import { startSync } from "../features/family/api/use-family-realtime"
import { example } from "./example"

test("Sinkronisasi menggabungkan event, menunggu drag, mengejar revisi tertinggi dan berhenti saat keluar", async t => {
  t.mock.timers.enable({ apis: ["setInterval", "setTimeout"] })
  const window = Object.assign(new EventTarget(), { setTimeout, clearTimeout, setInterval, clearInterval })
  const document = Object.assign(new EventTarget(), { hidden: false })
  Object.assign(globalThis, { window, document })
  Object.defineProperty(navigator, "onLine", { value: true, configurable: true })
  t.after(() => {
    for (const key of ["window", "document"]) Reflect.deleteProperty(globalThis, key)
    Reflect.deleteProperty(navigator, "onLine")
  })
  let cached = 100
  let server = 100
  let checks = 0
  let reads = 0
  let paused = false
  const states: string[] = []
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/token")) return Response.json({ data: null })
    if (url.includes("/revision")) {
      checks++
      return Response.json({ data: { revision: server } })
    }
    reads++
    return Response.json({ data: { revision: server, tree: example } })
  })
  const sync = startSync({
    id: "family", cached: () => cached, paused: () => paused, status: state => states.push(state),
    apply: snapshot => { assert.ok(snapshot.revision > cached); cached = snapshot.revision },
    revoke: () => assert.fail("Akses masih aktif"),
  })
  async function advance(ms: number) {
    t.mock.timers.tick(ms)
    await setImmediate()
  }
  await setImmediate()
  assert.deepEqual(states, ["fallback"])
  assert.equal(checks, 1)
  sync.receive(99)
  sync.receive(100)
  await advance(500)
  assert.equal(reads, 0)
  paused = true
  for (const revision of [101, 103, 102, 103]) sync.receive(revision)
  await advance(500)
  assert.equal(reads, 0)
  paused = false
  server = 102
  await advance(500)
  assert.equal(reads, 1)
  assert.equal(cached, 102)
  server = 103
  await advance(1100)
  assert.equal(cached, 103)
  document.hidden = true
  await advance(60000)
  assert.equal(checks, 1)
  document.hidden = false
  document.dispatchEvent(new Event("visibilitychange"))
  await setImmediate()
  assert.equal(checks, 2)
  await advance(60000)
  assert.equal(checks, 3)
  window.dispatchEvent(new Event("akar-logout"))
  sync.receive(110)
  await advance(60000)
  assert.equal(checks, 3)
  assert.equal(reads, 2)
})
