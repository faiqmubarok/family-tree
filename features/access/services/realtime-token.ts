import { createHash, createPrivateKey, createPublicKey, randomUUID, sign, verify } from "node:crypto"
import { z } from "zod"
import { RequestError } from "@/lib/api"
import { accountSession } from "@/lib/auth"
import { projectUrl, publishableKey } from "@/lib/supabase"
import type { Account } from "../data/access-validation"

const privateJwk = z.object({
  kid: z.string().min(1), kty: z.literal("EC"), crv: z.literal("P-256"),
  d: z.string().min(1), x: z.string().min(1), y: z.string().min(1),
})

function signingKey() {
  const json = process.env.AKAR_REALTIME_JWK
  if (json) {
    const jwk = privateJwk.parse(JSON.parse(json))
    return { kid: jwk.kid, key: createPrivateKey({ key: jwk, format: "jwk" }) }
  }
  const pem = process.env.AKAR_REALTIME_PRIVATE_KEY
  const kid = process.env.AKAR_REALTIME_KID
  if (pem && kid) return { kid, key: createPrivateKey(pem.replaceAll("\\n", "\n")) }
}

export async function realtimeToken(account: Account) {
  if (account.local || process.env.AKAR_REALTIME_ENABLED !== "true") return null
  const user = accountSession(account)
  if (!user) throw new RequestError("Sesi Anda telah berakhir.", 401)
  return issueTicket(user)
}

export async function issueTicket(user: NonNullable<ReturnType<typeof accountSession>>) {
  try {
    const config = signingKey()
    if (!config) return null
    const { kid, key } = config
    const publicKey = createPublicKey(key)
    const pub = publicKey.export({ format: "jwk" })
    if (pub.kty !== "EC" || pub.crv !== "P-256") return null
    const issuer = `${projectUrl}/auth/v1`
    const response = await fetch(`${issuer}/.well-known/jwks.json`, {
      next: { revalidate: 300 }, signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error()
    const { keys }: { keys: (JsonWebKey & { kid: string })[] } = await response.json()
    if (!keys.some(k => k.kid === kid && k.alg === "ES256" && k.kty === pub.kty &&
      k.crv === pub.crv && k.x === pub.x && k.y === pub.y)) return null
    const iat = Math.floor(Date.now() / 1000)
    const exp = iat + 300
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url")
    // Subjek sementara, bukan sesi Auth yang bisa dipakai untuk mengelola akun.
    const payload = encode({
      aud: "authenticated", role: "authenticated", iss: issuer, sub: randomUUID(), iat, exp,
      scope: "family:family", member_id: user.authId,
      login_hash: createHash("sha256").update(user.sessionId).digest("hex"),
    })
    const input = `${encode({ alg: "ES256", typ: "JWT", kid })}.${payload}`
    const bytes = Buffer.from(input)
    const signature = sign("sha256", bytes, { key, dsaEncoding: "ieee-p1363" })
    if (!verify("sha256", bytes, { key: publicKey, dsaEncoding: "ieee-p1363" }, signature)) return null
    return { token: `${input}.${signature.toString("base64url")}`, exp, publishableKey }
  } catch {
    throw new RequestError("Sinkronisasi langsung belum tersedia.", 503)
  }
}
