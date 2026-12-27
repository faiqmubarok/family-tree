import { publicEndpoint, RequestError } from "@/lib/api"
import { authReady } from "@/lib/supabase"
import { sessionConfirmationSchema } from "@/features/access/data/access-validation"
import { confirmLogin } from "@/features/access/services/login-service"

export const POST = publicEndpoint(async request => {
  if (!authReady) throw new RequestError("Layanan masuk belum terhubung.", 503)
  return confirmLogin(sessionConfirmationSchema.parse(await request.json()))
})
