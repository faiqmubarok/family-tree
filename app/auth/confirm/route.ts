import { NextResponse } from "next/server"
import { z } from "zod"
import { authReady, siteUrl } from "@/lib/supabase"
import { confirmLogin } from "@/features/access/services/login-service"

const confirmation = z.object({
  token_hash: z.string().min(16).max(256),
  type: z.enum(["email", "email_change", "magiclink", "invite"]),
})

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams
  const params = confirmation.safeParse(Object.fromEntries(query))
  // Browser meneruskan fragmen #access_token=… saat redirect tanpa fragmen.
  let status = "invalid"
  if (authReady && params.success) {
    const { token_hash, type } = params.data
    status = await confirmLogin({ hash: token_hash, type: type === "email_change" ? type : "email" })
      .catch(() => "unavailable")
  } else if (authReady && !query.has("token_hash") && !query.has("error")) {
    status = "confirm"
  }
  const response = NextResponse.redirect(new URL(status === "ok" ? "/" : `/?status=${status}`, siteUrl))
  response.headers.set("Cache-Control", "no-store")
  response.headers.set("Referrer-Policy", "no-referrer")
  return response
}
