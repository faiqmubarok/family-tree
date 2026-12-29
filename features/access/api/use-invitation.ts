import { useState, useSyncExternalStore } from "react"
import { QueryClient, queryOptions, useQuery } from "@tanstack/react-query"
import { request } from "@/features/family/api/use-family"
import { invitationSchema, type InvitationPreview } from "../data/access-validation"

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener)
  return () => window.removeEventListener("hashchange", listener)
}

export function useInvitation() {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => null)
  const parsed = invitationSchema.safeParse({ token: hash })
  const token = parsed.data?.token
  const [client] = useState(() => new QueryClient())
  const query = useQuery(queryOptions({
    queryKey: ["invitation", token],
    queryFn: () => request<InvitationPreview>("auth/invitation", { token }),
    enabled: !!token,
    gcTime: 0, retry: false, refetchOnWindowFocus: false, networkMode: "always",
  }), client)
  return { loading: hash === null || query.isLoading, token, query }
}
