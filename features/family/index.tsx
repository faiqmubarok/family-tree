"use client"

import { useCallback, useDeferredValue, useMemo, useRef, useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactFlowProvider } from "@xyflow/react"
import dynamic from "next/dynamic"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import type { FamilyId, Snapshot, Person } from "./data/family-validation"
import type { FamilyOperation } from "./data/operation-validation"
import type { Account } from "@/features/access/data/access-validation"
import { useFamily, request } from "./api/use-family"
import { arrange } from "./services/layout"
import { useBranches } from "./hooks/use-branches"
import { useToday } from "./hooks/use-today"
import { agesForYear } from "./services/dates"
import BranchPicker from "./components/branch-picker"
import { backupTree } from "./services/export"
import { Header, Views, type Panel } from "./components/navigation"
import Directory from "./components/directory"
import Profile from "./components/profile"
import MemberForm from "./components/member-form"
import Canvas from "./components/canvas"
import { Connection, History, Restore } from "./components/extras"
import Stats from "./components/stats"
import { LanguageContext, LanguageSetting, useLanguage } from "./components/salutations"
import Access from "@/features/access/components/access"
import EmailForm from "@/features/access/components/email-form"

const ExportDialog = dynamic(() => import("./components/export-dialog"), { loading: () => <p role="status">Menyiapkan silsilah…</p> })
type Props = { id: FamilyId; account: Account; initial: Snapshot; focus?: string; initialDay: string }
const titles: Record<Panel, string> = {
  export: "Ekspor silsilah",
  language: "Preferensi sapaan",
  branches: "Fokus cabang keluarga",
  profile: "Profil anggota", add: "Tambah anggota", edit: "Edit anggota", connection: "Cari hubungan",
  rename: "Ubah nama keluarga", history: "Riwayat perubahan", access: "Kelola akses",
  stats: "Statistik keluarga", restore: "Pulihkan cadangan", email: "Ganti email masuk",
}
const noPath: string[] = []

function Workspace({ account, id, initial, focus, initialDay }: Props) {
  const { tree: snapshot, asOfYear, revision, drag, save, execute, undo, redo, pending, status } = useFamily(id, initial)
  const today = useToday(initialDay)
  const year = Number(today.slice(0, 4))
  const tree = useMemo(() => agesForYear(snapshot, asOfYear, year), [snapshot, asOfYear, year])
  const mine = tree.people.find(p => p.id === account.personId)
  const preference = useLanguage(account.personId ?? "local")
  const [picked, setPicked] = useState(focus ?? mine?.id)
  const selected = useDeferredValue(picked)
  const [panel, setPanel] = useState<Panel | null>(() => focus && tree.people.some(p => p.id === focus) ? "profile" : null)
  const dialog = useRef<HTMLDivElement>(null)
  const [anchor, setAnchor] = useState("")
  const [list, setList] = useState(false)
  const [directory, setDirectory] = useState({ missing: "", key: 0 })
  const branches = useBranches(tree, focus)
  const { branch, plan, depth, levels, target, folded, fold } = branches
  const [route, setRoute] = useState<{ ids: string[]; title: string }>()
  const fullPlan = useMemo(() => branch ? arrange(tree) : plan, [branch, tree, plan])
  const person = tree.people.find(p => p.id === picked)
  const ownProfile = !!person && person.id === account.personId && !person.deceased
  const canEdit = account.admin || ownProfile
  const [editing, setEditing] = useState<Person>()
  const [baseline, setBaseline] = useState({ title: tree.title, revision })
  const show = useCallback((p: Panel) => {
    if (p === "rename" || p === "restore") setBaseline({ title: tree.title, revision })
    setAnchor("")
    setPanel(p)
  }, [tree.title, revision])
  const open = useCallback((key: string) => { setPicked(key); show("profile") }, [show])
  const edit = useCallback((key: string) => { setEditing(tree.people.find(p => p.id === key)); setPicked(key); show("edit") }, [show, tree.people])
  function incomplete(missing: string) {
    setPanel(null)
    setDirectory(prev => ({ missing, key: prev.key + 1 }))
    setList(true)
  }
  function chooseBranch(id: string) {
    setPanel(null)
    setRoute(undefined)
    setList(false)
    branches.choose(id)
  }
  function locate(key: string, path?: string[]) {
    setList(false)
    branches.locate(key, path)
  }
  function showRoute(ids: string[], title: string) {
    setPanel(null)
    setRoute({ ids, title })
    locate(ids[0], ids)
  }
  function go(key: string) {
    if (!list) {
      setRoute(undefined)
      locate(key)
    }
    open(key)
  }
  async function commit(operation: FamilyOperation, key?: string, receipt?: string) {
    const own = !account.admin
    const next = key ? await execute({ operation, own, receipt }) : await save(operation)
    if (!next) return
    setPanel(own ? "profile" : null)
    setRoute(undefined)
    if (key) {
      setPicked(key)
      if (!list && panel !== "edit") branches.locate(key, [key], next)
    }
    toast.success(own ? "Profil Anda tersimpan" : "Perubahan tersimpan")
  }
  async function backup() {
    try { await backupTree((await request<Snapshot>("backup")).tree) }
    catch { toast.error("Cadangan gagal dibuat. Periksa koneksi dan coba lagi.") }
  }
  return <main className="workspace">
    <Header {...{ tree, account, mine, list, show, go, backup }}
      sync={status === "offline" ? "Tidak ada koneksi" : status === "fallback" ? "Sinkronisasi otomatis setiap 60 detik"
        : status === "reconnecting" ? "Menyambungkan kembali…" : ""} />
    <section className="stage" aria-label="Silsilah keluarga">
      <Views {...{ list, depth, levels }} change={next => {
        if (next && !list) setDirectory({ missing: "", key: 0 })
        setList(next)
      }} branches={branches.index.choices.size > 0}
        route={route?.title} closeRoute={() => setRoute(undefined)}
        branch={branch?.label} pick={() => show("branches")} back={() => chooseBranch(branches.previous)}
        clear={() => chooseBranch("")} filter={level => { setRoute(undefined); branches.filter(level) }}
        connect={() => show("connection")} />
      {tree.people.length === 0 ? <Empty>
        <EmptyHeader><EmptyTitle>Pohon keluarga masih kosong</EmptyTitle>
          <EmptyDescription>{account.admin ? "Mulai dari diri sendiri atau kerabat yang paling Anda kenal." : "Admin belum menambahkan anggota."}</EmptyDescription>
        </EmptyHeader>
        {account.admin && <Button onClick={() => show("add")}><Plus data-icon="inline-start" />Tambah anggota pertama</Button>}
        {undo && <Button variant="outline" onClick={undo}>Urungkan</Button>}
        {redo && <Button variant="outline" onClick={redo}>Ulangi</Button>}
      </Empty> : <>
        <div className="map-wrap" hidden={list} inert={list}>
          <Canvas {...{ plan, depth, open, dragState: drag, undo, redo, pending, folded, fold }} tree={branches.visible}
            admin={account.admin && !branch} save={branch ? undefined : save}
            path={route?.ids ?? noPath} mine={mine?.id} selected={selected}
            focus={target.id} focusTick={target.tick} viewport={target.viewport} active={!list} />
        </div>
        {list && <Directory key={directory.key} {...{ tree, open, today }} plan={fullPlan} branches={branches.index}
          missing={account.admin ? directory.missing : ""} edit={account.admin ? edit : undefined} />}
      </>}
    </section>
    <LanguageContext value={preference.language}>
    <Dialog open={!!panel} onOpenChange={v => { if (!v) setPanel(null) }}>
      {panel && <DialogContent ref={dialog} initialFocus={dialog} className={["profile","add","edit","access"].includes(panel) ? "drawer" : "popup"}>
        {panel !== "profile" && <DialogTitle>{panel === "edit" && !account.admin ? "Edit profil saya" : titles[panel]}</DialogTitle>}
        {panel === "export" && account.admin && <ExportDialog tree={tree} close={() => setPanel(null)} />}
        {panel === "profile" && !person && <DialogTitle>Anggota sudah dihapus</DialogTitle>}
        {panel === "profile" && person && <Profile key={person.id} {...{ tree, person, go, commit }}
          mine={mine} showRoute={showRoute} branches={branches.index} chooseBranch={chooseBranch}
          pickBranch={() => { setAnchor(person.id); setPanel("branches") }}
          access={account.admin && person.id !== mine?.id && !person.deceased ? () => { setAnchor(person.id); setPanel("access") } : undefined}
          locate={list ? () => { setPanel(null); setRoute(undefined); locate(person.id) } : undefined}
          admin={account.admin} edit={canEdit ? () => edit(person.id) : undefined}
          add={() => { setPanel("add"); setAnchor(person.id) }} />}
        {panel === "add" && account.admin && <MemberForm {...{ tree, id, commit, anchor, open }} />}
        {panel === "edit" && editing && <MemberForm key={editing.id} {...{ tree, id, commit, editing }} saveOwn={!account.admin} />}
        {panel === "branches" && <BranchPicker tree={tree} index={branches.index} current={branch?.id ?? ""}
          parent={anchor} choose={chooseBranch} />}
        {panel === "connection" && <Connection tree={tree} start={person?.id} show={showRoute} />}
        {panel === "rename" && <form onSubmit={e => {
          e.preventDefault()
          void commit({ type: "rename-family", before: baseline.title, after: String(new FormData(e.currentTarget).get("title")) })
        }}><FieldGroup><Field><FieldLabel htmlFor="title">Nama keluarga</FieldLabel>
          <Input required name="title" id="title" maxLength={120} defaultValue={baseline.title} /></Field>
          <Button type="submit" disabled={pending}>Simpan</Button></FieldGroup></form>}
        {panel === "history" && <History id={id} />}
        {panel === "access" && account.admin && <Access account={account} people={tree.people} initial={anchor} />}
        {panel === "email" && <EmailForm current={account.email} />}
        {panel === "language" && <LanguageSetting {...preference} />}
        {panel === "stats" && <Stats tree={tree} levels={Math.max(0, ...fullPlan.units.map(u => u.depth + 1))}
          filter={account.admin ? incomplete : undefined} />}
        {panel === "restore" && <Restore id={id} commit={async tree => {
          try {
            await execute({ tree, revision: baseline.revision })
            setPanel(null)
            setRoute(undefined)
            toast.success("Cadangan dipulihkan")
          } catch (error) {
            if (error instanceof Error) toast.error(error.message)
            setPanel(null)
          }
        }} />}
      </DialogContent>}
    </Dialog>
    </LanguageContext>
  </main>
}

export default function Family(props: Props) {
  const [client] = useState(() => new QueryClient())
  return <QueryClientProvider client={client}>
    <ReactFlowProvider><Workspace {...props} /></ReactFlowProvider>
  </QueryClientProvider>
}
