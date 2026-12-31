import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useMemo, useRef, useState } from "react"
import { useFamilyRealtime } from "./use-family-realtime"
import { toast } from "sonner"
import { type FamilyId, type Snapshot, type Tree } from "../data/family-validation"
import type { AccessAction, AccessEntry, AccessResult } from "@/features/access/data/access-validation"

import type { FamilyOperation, Result } from "../data/operation-validation"
import { ApiError, request } from "./request"
export { request } from "./request"

const keys = {
  tree: (id: FamilyId) => ["tree", id] as const,
  history: (id: FamilyId) => ["history", id] as const,
  access: ["invitations"] as const,
}

const familyOptions = (id: FamilyId) => queryOptions({
  queryKey: keys.tree(id),
  queryFn: () => request<Snapshot>(`family?id=${id}`),
  enabled: false, retry: false,
})

type Command = { operation: FamilyOperation; own?: boolean; receipt?: string; replay?: boolean } | { tree: Tree; revision: number }
export function useFamily(id: FamilyId, initial: Snapshot) {
  const client = useQueryClient()
  const options = useMemo(() => familyOptions(id), [id])
  const { data } = useQuery({ ...options, initialData: initial })
  const busy = useRef(false)
  const dragging = useRef(false)
  const drag = useCallback((active: boolean) => { dragging.current = active }, [])
  const apply = useCallback(({ revision, tree, asOfYear }: Snapshot) => {
    const current = client.getQueryData<Snapshot>(keys.tree(id))
    if (current && current.revision >= revision) return
    client.setQueryData(keys.tree(id), { revision, tree, asOfYear })
    void client.invalidateQueries({ queryKey: keys.history(id) })
    void client.invalidateQueries({ queryKey: keys.access })
  }, [client, id])
  const paused = useCallback(() => busy.current || dragging.current, [])
  const { status, receive } = useFamilyRealtime(id, options.queryKey, apply, paused)
  const { mutateAsync, isPending } = useMutation({
    retry: false, networkMode: "always",
    mutationFn: (command: Command) => "tree" in command
      ? request<Result>("backup", { ...command, id, summary: "Pulihkan cadangan" }, "PUT")
      : request<Result>(command.own ? "profile" : "family", {
        id, revision: data.revision, operation: command.operation, receipt: command.receipt, replay: command.replay,
      }, "PATCH"),
    onSuccess: apply,
    onError: error => {
      if (error instanceof ApiError && error.details.revision) receive(error.details.revision)
    },
  })
  const [past, setPast] = useState<FamilyOperation[]>([])
  const [future, setFuture] = useState<FamilyOperation[]>([])
  const execute = useCallback(async (command: Command, mode: "edit" | "undo" | "redo" = "edit") => {
    if (busy.current) throw new Error("Tunggu penyimpanan selesai.")
    busy.current = true
    try {
      const result = await mutateAsync(command)
      const inverse = result.inverse
      if ("tree" in command) {
        setPast([])
        setFuture([])
      } else if (!command.own) {
        // Setiap respons memberi arah balik yang benar-benar diterapkan, termasuk saat Redo.
        if (mode === "undo") setPast(stack => stack.slice(0, -1))
        else if (inverse) setPast(stack => [...stack.slice(-29), inverse])
        if (mode === "redo") setFuture(stack => stack.slice(0, -1))
        else if (mode === "undo" && inverse) setFuture(stack => [...stack, inverse])
        else if (mode === "edit" && inverse) setFuture([])
      }
      return result.tree
    } finally { busy.current = false }
  }, [mutateAsync])
  const save = useCallback(async (operation: FamilyOperation, mode: "edit" | "undo" | "redo" = "edit") => {
    try { return await execute({ operation, replay: mode !== "edit" }, mode) }
    catch (error) {
      const message = error instanceof Error ? error.message : "Gagal menyimpan perubahan."
      const prefix = mode === "undo" ? "Tidak bisa mengurungkan perubahan. "
        : mode === "redo" ? "Tidak bisa mengulangi perubahan. " : ""
      toast.error(prefix + message)
      return false
    }
  }, [execute])
  const undo = useCallback(() => save(past.at(-1)!, "undo"), [past, save])
  const redo = useCallback(() => save(future.at(-1)!, "redo"), [future, save])
  return {
    ...data, save, execute, drag, pending: isPending, status,
    undo: past.length ? undo : undefined,
    redo: future.length ? redo : undefined,
  }
}

export function useHistory(id: FamilyId) {
  return useQuery({
    queryKey: keys.history(id),
    queryFn: () => request<{ id: number; actor: string; summary: string; createdAt: string }[]>(`changes?id=${id}`),
  })
}
export function useAccess() {
  const client = useQueryClient()
  const query = useQuery({ queryKey: keys.access, queryFn: () => request<AccessEntry[]>("access") })
  const mutation = useMutation({
    mutationFn: (data: AccessAction) => request<AccessResult>("access", data),
    onSuccess: async () => {
      void client.invalidateQueries({ queryKey: keys.history("family") })
      await client.invalidateQueries({ queryKey: keys.access })
    },
    onError: error => toast.error(error.message),
  })
  return { query, mutation }
}
export async function fetchPhoto(id: string, full = false) {
  const response = await fetch(`/api/photo?id=${id}${full ? "&size=full" : ""}`)
  if (!response.ok) throw new Error("Foto tidak dapat dimuat.")
  return new File([await response.blob()], "foto.webp", { type: "image/webp" })
}

export async function upload(id: FamilyId, file: File, avatar?: File) {
  const data = new FormData()
  data.set("id", id)
  data.set("file", file)
  if (avatar) data.set("avatar", avatar)
  return (await request<{ id: string }>("photo", data)).id
}
