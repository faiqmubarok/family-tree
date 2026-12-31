import { endpoint } from "@/lib/api"
import { realtimeToken } from "@/features/access/services/realtime-token"

export const POST = endpoint(false, async (_, account) => realtimeToken(account))
