import { useSyncExternalStore } from "react"
import { todayISO } from "../data/family-validation"

function subscribe(refresh: () => void) {
  const timer = window.setInterval(refresh, 60_000)
  document.addEventListener("visibilitychange", refresh)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener("visibilitychange", refresh)
  }
}

export function useToday(initial: string) {
  return useSyncExternalStore(subscribe, todayISO, () => initial)
}
