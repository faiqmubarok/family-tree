import type { NextConfig } from "next"

const config: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["elkjs"],
  outputFileTracingIncludes: { "/*": ["./prisma/supabase-ca.crt"] },
}
export default config
