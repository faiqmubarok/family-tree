import { useEffect, useRef, useState } from "react"
import { useTheme } from "next-themes"
import { signOut } from "@/features/access/api/auth"
import { Brand } from "@/components/brand"
import {
  ArrowLeft, CalendarDays, Check, ChevronDown, DatabaseBackup, Download, FileImage, FileUp, GitBranch, History,
  Layers, List, LogOut, Moon, Network, Pencil, Plus, Printer, Route, Search, Shield, Sun,
  UserRound, Mail, X, Languages,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  DropdownMenu as Menu, DropdownMenuContent as Content, DropdownMenuTrigger as Trigger,
  DropdownMenuItem as Item, DropdownMenuGroup as Group, DropdownMenuLabel as Label,
  DropdownMenuSeparator as Divider,
} from "@/components/ui/dropdown-menu"
import { matches, years } from "../services/graph"
import { Portrait } from "./portrait"
import type { Person, Tree } from "../data/family-validation"
import { roleLabels, type Account } from "@/features/access/data/access-validation"

export type Panel = "profile" | "add" | "edit" | "connection" | "rename" | "history" | "access" | "stats" | "restore" | "email" | "branches" | "language"

function MemberSearch({ people, go }: { people: Person[]; go: (id: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  const [show, setShow] = useState(false)
  const [term, setTerm] = useState("")
  const [index, setIndex] = useState(0)
  const results = show ? people.filter(p => matches(p, term)).slice(0, 30) : []
  function close() { setShow(false); setIndex(0); setTerm(""); ref.current?.blur() }
  function choose(p: Person) { close(); go(p.id) }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key.toLowerCase() === "k" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setShow(true)
        requestAnimationFrame(() => ref.current?.focus())
      }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])
  return <>
    <Button className="mobile-search" variant="ghost" size="icon" aria-label="Cari anggota" onClick={() => {
      setShow(true); requestAnimationFrame(() => ref.current?.focus())
    }}><Search /></Button>
    <div className="searchbox" data-show={show} onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) close()
    }}>
      <Search aria-hidden />
      <input type="search" role="combobox" aria-controls="member-results" aria-expanded={show}
        aria-activedescendant={show ? `member-${index}` : undefined}
        aria-label="Cari anggota keluarga" ref={ref} placeholder="Cari anggota keluarga..."
        onFocus={() => setShow(true)} value={term}
        onChange={e => { setTerm(e.target.value); setIndex(0) }}
        onKeyDown={e => {
          if (e.key === "Escape") close()
          if (e.key === "Enter" && results[index]) choose(results[index])
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            const i = Math.max(0, Math.min(results.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)))
            setIndex(i)
            document.getElementById(`member-${i}`)?.scrollIntoView({ block: "nearest" })
          }
        }}/>
      {!show ? <kbd>⌘ K</kbd> : <button aria-label="Tutup pencarian" onClick={close}><X /></button>}
      {show && <div id="member-results" role="listbox" className="results">
        {!results.length && <p>Nama tidak ditemukan.</p>}
        {results.map((p,i) => <button role="option" id={`member-${i}`} key={p.id}
          aria-selected={i === index} onMouseDown={e => e.preventDefault()} onClick={() => choose(p)}>
          <Portrait person={p} /><span className="truncate">{p.name}</span><small>{years(p)}</small>
        </button>)}
      </div>}
    </div>
  </>
}

type HeaderProps = {
  sync: string
  tree: Tree; account: Account; mine?: Person; list: boolean; birthdayCount: number
  show: (panel: Panel) => void; go: (id: string) => void; download: (type: "image" | "backup" | "pdf") => void
}

export function Header({ tree, account, mine, show, go, download, list, birthdayCount, sync }: HeaderProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const owner = account.role === "OWNER"
  const dark = resolvedTheme === "dark"
  const count = birthdayCount > 0 && <span className="birthday-count" title={`${birthdayCount} ulang tahun hari ini`}>
    {birthdayCount}<span className="sr-only"> ulang tahun hari ini</span>
  </span>
  return <header className="topbar">
    <Brand responsive />
    <Separator orientation="vertical" />
    <Menu>
      <Trigger className="family-menu"><span className="truncate">{tree.title}</span>{count}
        {sync && <span role="status" title={sync} className="size-2 shrink-0 rounded-full bg-muted-foreground">
          <span className="sr-only">{sync}</span></span>}<ChevronDown /></Trigger>
      <Content align="start">
        <Group><Label>Pohon keluarga</Label>
          {sync && <Label>{sync}</Label>}
          <Item onClick={() => show("stats")}><CalendarDays />Ulang tahun & statistik{count}</Item>
          {account.admin && <><Item className="mobile-export" disabled={list || !tree.people.length} onClick={() => download("image")}><FileImage />Simpan PNG</Item>
          <Item className="mobile-export" disabled={list || !tree.people.length} onClick={() => download("pdf")}><Printer />Cetak / PDF</Item></>}
          {owner && <><Item className="mobile-export" onClick={() => download("backup")}><DatabaseBackup />Cadangkan data</Item>
            <Item className="mobile-export" onClick={() => show("restore")}><FileUp />Pulihkan cadangan</Item></>}
          {owner && <Item onClick={() => show("rename")}><Pencil />Ubah nama keluarga</Item>}
        </Group>
      </Content>
    </Menu>
    <MemberSearch people={tree.people} go={go} />
    <nav className="actions">
      {account.admin && <Menu>
        <Trigger render={<Button variant="outline" aria-label="Ekspor" className="export" />}>
          <Download data-icon="inline-start" /><span>Ekspor</span>
        </Trigger>
        <Content align="end"><Group>
          <Item disabled={list || !tree.people.length} onClick={() => download("image")}><FileImage />Simpan PNG</Item>
          <Item disabled={list || !tree.people.length} onClick={() => download("pdf")}><Printer />Cetak / PDF</Item>
          {owner && <><Divider /><Item onClick={() => download("backup")}><DatabaseBackup />Cadangkan data</Item>
            <Item onClick={() => show("restore")}><FileUp />Pulihkan cadangan</Item></>}
        </Group></Content>
      </Menu>}
      {account.admin && <Button className="add-member" aria-label="Tambah anggota" onClick={() => show("add")}>
        <Plus data-icon="inline-start" /><span>Tambah anggota</span>
      </Button>}
      <Menu>
        <Trigger className="account" aria-label="Menu akun">{mine ? <Portrait person={mine} /> : <UserRound />}</Trigger>
        <Content align="end"><Group>
          <Label>{roleLabels[account.role]}{account.local ? " lokal" : ` · ${account.email}`}</Label>
          <Divider />
          {mine && <Item onClick={() => go(mine.id)}><UserRound />Profil saya</Item>}
          {!account.local && <Item onClick={() => show("email")}><Mail />Ganti email masuk</Item>}
          <Item onClick={() => show("stats")}><CalendarDays />Ulang tahun & statistik{count}</Item>
          {account.admin && <>
            <Item onClick={() => show("access")}><Shield />Kelola akses</Item>
            <Item onClick={() => show("history")}><History />Riwayat perubahan</Item>
          </>}
          <Item onClick={() => show("language")}><Languages />Preferensi sapaan</Item>
          <Item onClick={() => setTheme(dark ? "light" : "dark")}>{dark ? <Sun /> : <Moon />}{dark ? "Mode terang" : "Mode gelap"}</Item>
          {!account.local && <Item onClick={() => signOut()}><LogOut />Keluar</Item>}
        </Group></Content>
      </Menu>
    </nav>
  </header>
}

type ViewsProps = {
  list: boolean; change: (list: boolean) => void; depth: number; levels: number
  filter: (depth: number) => void; connect: () => void
  branches: boolean; branch?: string; pick: () => void; back: () => void; clear: () => void
  route?: string; closeRoute: () => void
}
export function Views({ list, change, depth, levels, filter, connect, branches, branch, pick, back, clear, route, closeRoute }: ViewsProps) {
  return <div className="views">
    <ToggleGroup className="dock" value={[list ? "list" : "tree"]} spacing={1}
      onValueChange={v => { if (v.length) change(v[0] === "list") }} aria-label="Tampilan">
      <ToggleGroupItem value="tree" aria-label="Pohon"><Network />Pohon</ToggleGroupItem>
      <ToggleGroupItem value="list" aria-label="Daftar"><List />Daftar</ToggleGroupItem>
    </ToggleGroup>
    {!list && route && <div className="dock path-note"><span className="truncate" title={route}>{route}</span>
      <Button variant="ghost" size="icon" aria-label="Tutup jalur" onClick={closeRoute}><X /></Button>
    </div>}
    {!list && !route && branches && !branch && <button className="branch-filter dock" onClick={pick} aria-label="Pilih cabang keluarga">
      <GitBranch />Semua cabang<ChevronDown />
    </button>}
    {!list && !route && branch && <nav aria-label="Cabang aktif" className="branch-trail dock">
      <Button variant="ghost" size="icon" aria-label="Kembali ke tampilan sebelumnya" onClick={back}><ArrowLeft /></Button>
      <button type="button" className="truncate" title={branch} onClick={pick}>{branch}</button>
      <Button variant="ghost" size="icon" aria-label="Lihat seluruh keluarga" title="Lihat seluruh keluarga" onClick={clear}><X /></Button>
    </nav>}
    {!list && !route && levels > 0 && <Menu>
      <Trigger className="filter dock" aria-label="Filter generasi dan cabang">
        <Layers /><span>{depth ? `${depth} generasi` : "Semua generasi"}</span><ChevronDown />
      </Trigger>
      <Content align="start"><Group>
        {branches && <Item className="mobile-branch" onClick={pick}><GitBranch />Pilih cabang keluarga</Item>}
        <Item onClick={() => filter(0)}>Semua generasi{!depth && <Check />}</Item>
        {Array.from({ length: levels - 1 }, (_, i) => <Item key={i} onClick={() => filter(i + 1)}>
          {i + 1} generasi{depth === i + 1 && <Check />}</Item>)}
      </Group></Content>
    </Menu>}
    <button className="find-link dock" type="button" onClick={connect}><Route />Cari hubungan</button>
  </div>
}
