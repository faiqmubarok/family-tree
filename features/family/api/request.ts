import type { Conflict } from "../data/operation-validation"
import type { likelyDuplicates } from "../services/duplicates"

export class ApiError extends Error {
  constructor(readonly status: number, readonly details: {
    message: string; code?: string; conflicts?: Conflict[]; revision?: number; candidates?: ReturnType<typeof likelyDuplicates>
  }) { super(details.message || "Gagal memuat data.") }
}

export async function request<T>(url: string, body?: unknown, method = "POST", signal?: AbortSignal): Promise<T> {
  const file = body instanceof FormData
  const response = await fetch(`/api/${url}`, {
    signal,
    method: body ? method : "GET",
    headers: file ? { "x-akar": "1" } : { "Content-Type": "application/json", "x-akar": "1" },
    body: file ? body : JSON.stringify(body),
  })
  const result = await response.json()
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined")
      window.dispatchEvent(new Event("akar-session-ended"))
    throw new ApiError(response.status, result)
  }
  return result.data
}
