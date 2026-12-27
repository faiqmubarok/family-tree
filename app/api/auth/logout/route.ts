import { publicEndpoint } from "@/lib/api"
import { logout } from "@/features/access/services/login-service"

export const POST = publicEndpoint(logout)
