import { publicEndpoint } from "@/lib/api"
import { invitationSchema } from "@/features/access/data/access-validation"
import { previewInvitation } from "@/features/access/services/invitation"
import { digest } from "@/features/access/services/login-service"
import { accessStore } from "@/features/access/services/repository"

export const POST = publicEndpoint(async request => {
  const { token } = invitationSchema.parse(await request.json())
  return previewInvitation(accessStore(), digest(token))
})
