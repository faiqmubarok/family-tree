import { useCallback, useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { Ticket, privateChannel } from "@/lib/supabase-realtime"
import type { FamilyId, Snapshot } from "../data/family-validation"
import { ApiError, request } from "./request"

type Status = "connecting" | "connected" | "fallback" | "offline" | "reconnecting"
type Channel = ReturnType<typeof privateChannel>
type Options = {
  id: FamilyId
  cached: () => number
  apply: (snapshot: Snapshot) => void
  paused: () => boolean
  status: (status: Status) => void
  revoke: () => void
}

export function startSync({ id, cached, apply, paused, status, revoke }: Options) {
  let stopped = false
  let connected = false
  let channel: Channel | undefined
  let highest = cached()
  let checking = false
  let recheck = false
  let fetching = false
  let failures = 0
  let attempts = 0
  let generation = 0
  let configured = true
  let poll: number | undefined
  let retry: number | undefined
  let flush: number | undefined
  const active = () => !stopped && navigator.onLine && !document.hidden
  const controller = new AbortController()
  const tabs = typeof window.BroadcastChannel === "function" ? new window.BroadcastChannel("akar-session") : null
  const signal = () => AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
  function sessionEnded() {
    if (stopped) return
    stop()
    revoke()
  }
  function denied(error: unknown) {
    if (!(error instanceof ApiError) || ![401, 403].includes(error.status)) return false
    sessionEnded()
    return true
  }
  function schedule(delay = 450) {
    if (!active() || fetching || highest <= cached() || flush !== undefined) return
    flush = window.setTimeout(async () => {
      flush = undefined
      if (!active() || highest <= cached()) return
      if (paused()) return schedule()
      fetching = true
      try {
        const snapshot = await request<Snapshot>(`family?id=${id}`, undefined, "GET", signal())
        if (active() && !paused() && snapshot.revision > cached()) apply(snapshot)
        failures = snapshot.revision < highest ? failures + 1 : 0
      } catch (error) {
        if (!denied(error)) failures++
      } finally {
        fetching = false
        schedule(Math.min(60000, 500 * 2 ** Math.min(failures, 7)))
      }
    }, delay)
  }
  function receive(revision: number) {
    highest = Math.max(revision, highest)
    schedule()
  }
  async function check(afterJoin = false) {
    if (!active()) return
    if (checking) {
      recheck ||= afterJoin
      return
    }
    checking = true
    try {
      const data = await request<{ revision: number }>(`family/revision?id=${id}`, undefined, "GET", signal())
      receive(data.revision)
    } catch (error) {
      if (!denied(error) && connected) fallback()
    } finally {
      checking = false
      if (recheck) { recheck = false; void check() }
    }
  }
  function disconnect() {
    generation++
    connected = false
    window.clearTimeout(retry)
    channel?.close()
    channel = undefined
  }
  function fallback(available = configured) {
    configured = available
    disconnect()
    if (stopped) return
    status(!navigator.onLine ? "offline" : configured ? "reconnecting" : "fallback")
    if (poll === undefined) {
      poll = window.setInterval(check, 60000)
      void check()
    }
    if (configured) attempts++
    if (configured && active()) {
      retry = window.setTimeout(connect, Math.min(120000, 3000 * 2 ** Math.min(attempts - 1, 6)))
    }
  }
  async function connect() {
    if (stopped || !navigator.onLine) return
    const attempt = ++generation
    const current = () => attempt === generation && !stopped
    window.clearTimeout(retry)
    retry = window.setTimeout(() => { if (current()) fallback() }, 20000)
    try {
      const ticket = await request<Ticket | null>("realtime/token", {}, "POST", signal())
      if (!current()) return
      if (!ticket) return fallback(false)
      const renew = () => {
        window.clearTimeout(retry)
        retry = window.setTimeout(connect, Math.max(15000, ticket.exp * 1000 - Date.now() - 60000))
      }
      if (channel) {
        await channel.refresh(ticket)
        if (current()) renew()
        return
      }
      const { privateChannel } = await import("@/lib/supabase-realtime")
      if (!current()) return
      channel = privateChannel(ticket, receive, ok => {
        if (stopped || !channel) return
        if (!ok) return fallback()
        connected = true
        attempts = 0
        window.clearInterval(poll)
        poll = undefined
        status("connected")
        renew()
        void check(true)
      })
    } catch (error) {
      if (current() && !denied(error)) fallback()
    }
  }
  function resume() {
    if (!navigator.onLine) return fallback()
    if (!active()) return
    void check()
    if (!configured) status("fallback")
    else if (!channel && poll !== undefined && attempts > 0) void connect()
  }
  function stop() {
    if (stopped) return
    stopped = true
    tabs?.close()
    controller.abort()
    disconnect()
    window.clearInterval(poll)
    window.clearTimeout(flush)
    window.removeEventListener("online", resume)
    window.removeEventListener("offline", resume)
    window.removeEventListener("akar-logout", stop)
    window.removeEventListener("akar-session-ended", sessionEnded)
    document.removeEventListener("visibilitychange", resume)
  }
  window.addEventListener("online", resume)
  window.addEventListener("offline", resume)
  window.addEventListener("akar-logout", stop)
  window.addEventListener("akar-session-ended", sessionEnded)
  tabs?.addEventListener("message", event => { if (event.data === "logout") sessionEnded() })
  document.addEventListener("visibilitychange", resume)
  queueMicrotask(() => {
    if (stopped) return
    if (!navigator.onLine) return fallback()
    void connect()
  })
  return { stop, receive }
}

export function useFamilyRealtime(id: FamilyId, queryKey: readonly string[], apply: Options["apply"], paused: Options["paused"]) {
  const [status, setStatus] = useState<Status>("connecting")
  const client = useQueryClient()
  const notify = useRef<(revision: number) => void>(undefined)
  const receive = useCallback((revision: number) => notify.current?.(revision), [])
  useEffect(() => {
    const sync = startSync({
      id, cached: () => client.getQueryData<Snapshot>(queryKey)?.revision ?? -1,
      apply, paused, status: setStatus,
      revoke: () => { client.clear(); window.location.replace("/") },
    })
    notify.current = sync.receive
    return () => { notify.current = undefined; sync.stop() }
  }, [apply, client, id, paused, queryKey])
  return { status, receive }
}
