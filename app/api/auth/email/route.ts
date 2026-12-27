import { endpoint } from "@/lib/api"
import { changeEmailSchema } from "@/features/access/data/access-validation"
import { changeEmail } from "@/features/access/services/login-service"

export const POST = endpoint(false, async request => {
  const { email } = changeEmailSchema.parse(await request.json())
  await changeEmail(email)
  return null
})
