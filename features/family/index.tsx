"use client"

import { useCallback, useDeferredValue, useMemo, useRef, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactFlowProvider, useReactFlow } from "@xyflow/react"
import { Plus, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { FamilyId, Snapshot, Tree } from "./data/family-validation"
import type { Account } from "@/features/access/data/access-validation"
import { useFamily, request } from "./api/use-family"
import { arrange } from "./services/layout"
import { exportTree } from "./services/export"
import { Header, Views, type Panel } from "./components/navigation"
import Directory from "./components/directory"
import Profile from "./components/profile"
import MemberForm from "./components/member-form"
import Canvas from "./components/canvas"
import { Connection, History, Restore, Stats } from "./components/extras"
import Access from "@/features/access/components/access"
import EmailForm from "@/features/access/components/email-form"

type Props = { id: FamilyId; account: Account; initial: Snapshot; focus?: string }
const titles: Record<Panel, string> = {
  profile: "Profil anggota", add: "Tambah anggota", edit: "Edit anggota", connection: "Cari hubungan",
  rename: "Ubah nama keluarga", history: "Riwayat perubahan", access: "Kelola akses",
  stats: "Ringkasan keluarga", restore: "Pulihkan cadangan", email: "Ganti email masuk",
}
const noPath: string[] = []

function Workspace({ account, id, initial, focus }: Props) {
  const { tree, save, saveProfile, undo, redo, pending } = useFamily(id, initial)
  const { getNodes } = useReactFlow()
  const mine = tree.people.find(p => p.id === account.personId)
  const [picked, setPicked] = useState(focus ?? mine?.id)
  const selected = useDeferredValue(picked)
  const [panel, setPanel] = useState<Panel | null>(() => focus && tree.people.some(p => p.id === focus) ? "profile" : null)
  const dialog = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState("")
  const [list, setList] = useState(false)
  const [depth, setDepth] = useState(!focus && tree.people.length > 80 ? 3 : 0)
  const [route, setRoute] = useState<{ ids: string[]; title: string }>()
  const [target, setTarget] = useState<{ id?: string; tick: number }>({ id: focus, tick: 0 })
  const plan = useMemo(() => arrange(tree), [tree])
  const levels = Math.max(0, ...plan.units.map(u => u.depth + 1))
  const person = tree.people.find(p => p.id === picked)
  const ownProfile = !!person && person.id === account.personId && !person.deceased
  const canEdit = account.admin || ownProfile
  const show = useCallback((p: Panel) => { setAnchor(""); setPanel(p) }, [])
  const open = useCallback((key: string) => { setPicked(key); show("profile") }, [show])
  const expand = useCallback(() => setDepth(0), [])
  function locate(key: string) {
    setDepth(0)
    setList(false)
    setTarget(t => ({ id: key, tick: t.tick + 1 }))
  }
  function go(key: string) {
    if (!list) {
      setRoute(undefined)
      locate(key)
    }
    open(key)
  }
  async function commit(next: Tree, summary: string, key?: string) {
    if (!await save(next, summary, panel === "restore" ? "restore" : "edit")) return
    setPanel(null)
    setRoute(undefined)
    if (key) {
      setPicked(key)
      if (!list && panel !== "edit") locate(key)
    }
    toast.success("Perubahan tersimpan")
  }
  async function download(type: "image" | "backup" | "pdf") {
    try {
      const source = type === "backup" ? (await request<Snapshot>("backup")).tree : tree
      await exportTree(source, type, getNodes())
    }
    catch { toast.error("Ekspor gagal. Coba lagi atau tampilkan lebih sedikit generasi.") }
  }
  return <main className="workspace">
    <Header {...{ tree, account, mine, list, show, go, download }} />
    <section className="stage" aria-label="Silsilah keluarga">
      <Views {...{ list, change: setList, depth, levels }} filter={level => {
        setTarget(t => ({ tick: t.tick + 1 })); setRoute(undefined); setDepth(level)
      }} connect={() => show("connection")} />
      {tree.people.length === 0 ? <Empty>
        <EmptyHeader><EmptyTitle>Pohon keluarga masih kosong</EmptyTitle>
          <EmptyDescription>{account.admin ? "Mulai dari diri sendiri atau kerabat yang paling Anda kenal." : "Admin belum menambahkan anggota."}</EmptyDescription>
        </EmptyHeader>
        {account.admin && <Button onClick={() => show("add")}><Plus data-icon="inline-start" />Tambah anggota pertama</Button>}
        {undo && <Button variant="outline" onClick={undo}>Urungkan</Button>}
        {redo && <Button variant="outline" onClick={redo}>Ulangi</Button>}
      </Empty> : <>
        <div className="map-wrap" hidden={list} inert={list}>
          <Canvas {...{ tree, plan, depth, open, save, undo, redo, pending }} admin={account.admin}
            path={route?.ids ?? noPath} mine={mine?.id} selected={selected} expand={expand}
            focus={target.id} focusTick={target.tick} active={!list} />
          {route && <div className="dock path-note">{route.title}
            <Button variant="ghost" size="icon" aria-label="Tutup jalur" onClick={() => setRoute(undefined)}><X /></Button></div>}
        </div>
        {list && <Directory people={tree.people} open={open} />}
      </>}
    </section>
    <Dialog open={!!panel} onOpenChange={v => { if (!v) setPanel(null) }}>
      {panel && <DialogContent ref={dialog} initialFocus={dialog} className={["profile","add","edit","access"].includes(panel) ? "drawer" : "popup"}>
        <DialogTitle>{panel === "edit" && !account.admin ? "Edit profil saya" : titles[panel]}</DialogTitle>
        {panel === "profile" && person && <Profile key={person.id} {...{ tree, person, go, commit }}
          access={account.admin && person.id !== mine?.id && !person.deceased ? () => { setAnchor(person.id); setPanel("access") } : undefined}
          locate={list ? () => { setPanel(null); setRoute(undefined); locate(person.id) } : undefined}
          admin={account.admin} edit={canEdit ? () => show("edit") : undefined}
          add={() => { setPanel("add"); setAnchor(person.id) }} />}
        {panel === "add" && account.admin && <MemberForm {...{ tree, id, commit, anchor }} />}
        {panel === "edit" && person && canEdit && <MemberForm key={person.id} {...{ tree, id, commit }} editing={person}
          saveOwn={account.admin ? undefined : async (person, file) => {
            await saveProfile({ person, file })
            setPanel("profile")
            toast.success("Profil Anda tersimpan")
          }} />}
        {panel === "connection" && <Connection tree={tree} start={person?.id} show={(ids, title) => {
          setPanel(null); setRoute({ ids, title }); locate(ids[0])
        }} />}
        {panel === "rename" && <form onSubmit={e => {
          e.preventDefault()
          void commit({ ...tree, title: String(new FormData(e.currentTarget).get("title")) }, "Ubah nama keluarga")
        }}><FieldGroup><Field><FieldLabel htmlFor="title">Nama keluarga</FieldLabel>
          <Input required name="title" id="title" maxLength={120} defaultValue={tree.title} /></Field>
          <Button type="submit" disabled={pending}>Simpan</Button></FieldGroup></form>}
        {panel === "history" && <History id={id} />}
        {panel === "access" && account.admin && <Access account={account} people={tree.people} initial={anchor} />}
        {panel === "email" && <EmailForm current={account.email} />}
        {panel === "stats" && <Stats tree={tree} levels={levels} />}
        {panel === "restore" && <Restore id={id} commit={commit} />}
      </DialogContent>}
    </Dialog>
  </main>
}

export default function Family(props: Props) {
  const [client] = useState(() => new QueryClient())
  return <QueryClientProvider client={client}>
    <ReactFlowProvider><Workspace {...props} /></ReactFlowProvider>
  </QueryClientProvider>
}
