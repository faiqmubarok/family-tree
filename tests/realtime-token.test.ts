import { strict as assert } from "node:assert"
import { createHash, generateKeyPairSync, randomUUID, verify } from "node:crypto"
import { test } from "node:test"
import { issueTicket, realtimeToken } from "../features/access/services/realtime-token"

test("JWT Realtime dibatasi ke satu topik, umur 5 menit dan kunci tepercaya proyek", async t => {
  const names = ["AKAR_REALTIME_JWK", "AKAR_REALTIME_ENABLED", "AKAR_REALTIME_PRIVATE_KEY", "AKAR_REALTIME_KID"]
  const original = new Map(names.map(k => [k, process.env[k]]))
  t.after(() => {
    for (const [name, value] of original) {
      if (value === undefined) delete process.env[name]
      else process.env[name] = value
    }
  })
  for (const name of names) delete process.env[name]
  const account = { personId: "anggota", email: "uji@example.org", admin: false, role: "VIEWER", local: false } as const
  const user = { sessionId: randomUUID(), authId: randomUUID() }
  assert.equal(await realtimeToken(account), null)
  process.env.AKAR_REALTIME_ENABLED = "true"
  assert.equal(await realtimeToken({ ...account, local: true }), null)
  await assert.rejects(realtimeToken(account), { status: 401 })
  assert.equal(await issueTicket(user), null)

  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" })
  const kid = randomUUID()
  const publicJwk = { ...publicKey.export({ format: "jwk" }), kid, alg: "ES256" }
  let trusted = false
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ keys: trusted ? [publicJwk] : [] }))
  process.env.AKAR_REALTIME_JWK = JSON.stringify({ ...privateKey.export({ format: "jwk" }), kid })
  assert.equal(await issueTicket(user), null)
  trusted = true
  const result = await issueTicket(user)
  assert.ok(result)
  const [head, body, signature] = result.token.split(".")
  assert.ok(verify("sha256", Buffer.from(`${head}.${body}`), { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url")))
  assert.deepEqual(JSON.parse(Buffer.from(head, "base64url").toString()), { alg: "ES256", typ: "JWT", kid })
  const claims = JSON.parse(Buffer.from(body, "base64url").toString())
  assert.equal(claims.exp - claims.iat, 300)
  assert.equal(claims.exp, result.exp)
  assert.equal(claims.scope, "family:family")
  assert.equal(claims.role, "authenticated")
  assert.equal(claims.member_id, user.authId)
  assert.notEqual(claims.sub, user.authId)
  assert.equal(claims.login_hash, createHash("sha256").update(user.sessionId).digest("hex"))
  assert.ok(!JSON.stringify(claims).includes(user.sessionId))
  assert.deepEqual(Object.keys(result).sort(), ["exp", "publishableKey", "token"])
  delete process.env.AKAR_REALTIME_JWK
  process.env.AKAR_REALTIME_KID = kid
  process.env.AKAR_REALTIME_PRIVATE_KEY = privateKey.export({ format: "pem", type: "pkcs8" }).toString()
  assert.ok(await issueTicket(user))
})
