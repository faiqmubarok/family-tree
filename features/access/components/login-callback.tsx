"use client"

import { useEffect, useRef } from "react"
import { confirmSession } from "../api/auth"

export default function LoginCallback({ expected }: { expected: boolean }) {
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return
    const params = new URLSearchParams(location.hash.slice(1))
    if (!expected && !params.has("access_token") && !params.has("error")) return
    started.current = true
    history.replaceState(history.state, "", location.pathname)
    const token = params.get("refresh_token")
    if (!token || !params.has("access_token") || params.has("error")) {
      location.replace("/?status=invalid")
      return
    }
    confirmSession(token)
      .then(status => location.replace(status === "ok" ? "/" : "/?status=invalid"))
      .catch(() => location.replace("/?status=unavailable"))
  }, [expected])

  return expected ? <p role="status">Memverifikasi tautan masuk…</p> : null
}
