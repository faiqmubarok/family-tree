import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useState } from "react"
import { toast } from "sonner"
import { profileFields, treeSchema, type FamilyId, type Person, type ProfileUpdate, type Snapshot, type Tree, type Update } from "../data/family-validation"
import type { AccessAction, AccessEntry, AccessResult } from "@/features/access/data/access-validation"

export async function request<T>(url: string, body?: unknown, method = "POST"): Promise<T> {
  const file = body instanceof FormData
  const response = await fetch(`/api/${url}`, {
    method: body ? method : "GET",
    headers: file ? { "x-akar": "1" } : { "Content-Type": "application/json", "x-akar": "1" },
    body: file ? body : JSON.stringify(body),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.message || "Gagal memuat data.")
  return result.data
}

const keys = {
  tree: (id: FamilyId) => ["tree", id] as const,
  history: (id: FamilyId) => ["history", id] as const,
  access: ["invitations"] as const,
}

const familyOptions = (id: FamilyId) => queryOptions({
  queryKey: keys.tree(id),
  queryFn: () => request<Snapshot>(`family?id=${id}`),
  staleTime: Infinity,
})

export function useFamily(id: FamilyId, initial: Snapshot) {
  const client = useQueryClient()
  const { data } = useQuery({ ...familyOptions(id), initialData: initial })
  const [past, setPast] = useState<Tree[]>([])
  const [future, setFuture] = useState<Tree[]>([])
  const profile = useMutation({
    mutationFn: ({ person, file }: { person: Person; file?: File }) => {
      const update: ProfileUpdate = {
        personId: person.id, revision: data.revision, fields: profileFields.parse(person), removePhoto: !person.photo,
      }
      const body = new FormData()
      body.set("profile", JSON.stringify(update))
      if (file) body.set("file", file)
      return request<Snapshot>("profile", body, "PUT")
    },
    onSuccess: result => {
      client.setQueryData(keys.tree(id), result)
      void client.invalidateQueries({ queryKey: keys.history(id) })
    },
  })
  const mutation = useMutation({
    mutationFn: ({ update, restore }: { update: Update; restore: boolean }) =>
      request<Snapshot>(restore ? "backup" : "family", update, "PUT"),
    onSuccess: result => {
      client.setQueryData(keys.tree(id), result)
      void client.invalidateQueries({ queryKey: keys.history(id) })
      void client.invalidateQueries({ queryKey: keys.access })
    },
  })
  const { mutateAsync, isPending } = mutation
  const save = useCallback(async (tree: Tree, summary: string, mode = "edit") => {
    if (isPending) return false
    const parsed = treeSchema.safeParse(tree)
    if (!parsed.success) {
      toast.error(parsed.error.issues[0].message)
      return false
    }
    try {
      await mutateAsync({ update: { tree: parsed.data, summary, id, revision: data.revision }, restore: mode === "restore" })
      setPast(prev => mode === "undo" ? prev.slice(0, -1) : [...prev.slice(-29), data.tree])
      setFuture(prev => mode === "undo" ? [...prev, data.tree] : mode === "redo" ? prev.slice(0, -1) : [])
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Gagal menyimpan perubahan.")
      return false
    }
  }, [data, id, isPending, mutateAsync])
  const undo = useCallback(() => save(past.at(-1)!, "Urungkan perubahan", "undo"), [past, save])
  const redo = useCallback(() => save(future.at(-1)!, "Ulangi perubahan", "redo"), [future, save])
  return {
    tree: data.tree, save, saveProfile: profile.mutateAsync, pending: isPending || profile.isPending,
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
export async function upload(id: FamilyId, file: File) {
  const data = new FormData()
  data.set("id", id)
  data.set("file", file)
  return (await request<{ id: string }>("photo", data)).id
}
