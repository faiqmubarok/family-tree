import { publicEndpoint } from "@/lib/api"
import { loginSchema } from "@/features/access/data/access-validation"
import { sendLogin } from "@/features/access/services/login-service"

export const POST = publicEndpoint(async request => {
  const { email, token } = loginSchema.parse(await request.json())
  await sendLogin(email, token)
  return null
})
