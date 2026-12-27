import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { authReady, cookieOptions, projectUrl, publishableKey } from "@/lib/supabase"

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  if (!authReady) return response
  const supabase = createServerClient(projectUrl, publishableKey, {
    cookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: values => {
        for (const { name, value } of values) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of values) response.cookies.set(name, value, options)
        response.headers.set("Cache-Control", "private, no-store")
      },
    },
  })
  await supabase.auth.getClaims()
  return response
}

export const config = { matcher: ["/"] }
