import { RealtimeClient } from "@supabase/supabase-js"
import { projectUrl } from "./project"

export type Ticket = { publishableKey: string; token: string; exp: number }

export function privateChannel(ticket: Ticket, revision: (value: number) => void, status: (ok: boolean) => void) {
  const socket = new RealtimeClient(`${projectUrl.replace("https:", "wss:")}/realtime/v1`, {
    params: { apikey: ticket.publishableKey },
  })
  let closed = false
  const refresh = (next: Ticket) => socket.setAuth(next.token)
  void refresh(ticket).then(() => {
    if (closed) return
    socket.channel("family:family", { config: { private: true } })
      .on("broadcast", { event: "family-updated" }, ({ payload }) => {
        if (!closed && Number.isSafeInteger(payload?.revision)) revision(payload.revision)
      })
      .subscribe(state => { if (!closed) status(state === "SUBSCRIBED") })
  }).catch(() => { if (!closed) status(false) })
  return {
    refresh,
    close() {
      closed = true
      void socket.removeAllChannels()
      void socket.disconnect()
    },
  }
}
