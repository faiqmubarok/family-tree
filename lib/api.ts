import { Prisma } from "@/generated/prisma/client"
import { ZodError } from "zod"
import { getAccount } from "./auth"
import type { Account } from "@/features/access/data/access-validation"

export class RequestError extends Error {
  constructor(message: string, readonly status = 400,
    readonly details: { code?: string; revision?: number; conflicts?: unknown; candidates?: unknown } = {}) { super(message) }
}

export function publicEndpoint(action: (request: Request) => Promise<unknown>) {
  return async (request: Request) => {
    try {
      if (request.method !== "GET") {
        const origin = request.headers.get("origin")
        if ((origin && new URL(origin).host !== request.headers.get("host")) ||
            request.headers.get("x-akar") !== "1") throw new RequestError("Permintaan ditolak.", 403)
      }
      const data = await action(request)
      if (data instanceof Response) return data
      return Response.json({ success: true, data }, { headers: { "Cache-Control": "private, no-store" } })
    } catch (error) {
      let failure = new RequestError("Gagal mengakses data. Periksa koneksi database.", 500)
      if (error instanceof ZodError) failure = new RequestError(error.issues[0].message, 422)
      else if (error instanceof RequestError) failure = error
      else if (error instanceof SyntaxError) failure = new RequestError("Data tidak dapat dibaca.")
      else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")
        failure = new RequestError("Alamat email atau akun sudah terdaftar.", 409)
      else if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025")
        failure = new RequestError("Data sudah diubah admin lain. Muat ulang untuk melanjutkan.", 409)
      else console.error(error)
      return Response.json({ success: false, message: failure.message,
        ...([401, 403].includes(failure.status) && { code: "ACCESS_CHANGED" }), ...failure.details },
      { status: failure.status, headers: { "Cache-Control": "private, no-store" } })
    }
  }
}

export function endpoint(admin: boolean | "owner", action: (request: Request, account: Account) => Promise<unknown>) {
  return publicEndpoint(async request => {
    const account = await getAccount()
    if (!account) throw new RequestError("Masuk kembali untuk membuka silsilah.", 401)
    if (admin === "owner" && account.role !== "OWNER") throw new RequestError("Hanya pemilik yang diizinkan.", 403)
    if (admin && !account.admin) throw new RequestError("Hanya admin yang bisa mengubah data.", 403)
    return action(request, account)
  })
}
