import type { FamilyOperation } from "../data/operation-validation";
import { useMemo, useState } from "react";
import {
  ChevronRight,
  Ellipsis,
  GitBranch,
  Link,
  MessageCircle,
  Network,
  Pencil,
  Plus,
  Route,
  Shield,
  Trash2,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu as Menu,
  DropdownMenuContent as Content,
  DropdownMenuTrigger as Trigger,
  DropdownMenuItem as Item,
  DropdownMenuGroup as Group,
  DropdownMenuSeparator as Divider,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { Portrait } from "./portrait";
import { ProfilePhoto } from "./photo-viewer";
import { Salutations } from "./salutations";
import { birthRanks, memorialName, sortChildren } from "../services/lineage";
import type { Person, Tree } from "../data/family-validation";
import { explainConnection, label, other, years } from "../services/graph";
import type { BranchIndex } from "../services/branches";
import { displayDate } from "../services/dates";
import { whatsappLink } from "../services/contact";
import { cn } from "cn";

export function ProfileDetails({ person: p, order }: { person: Person; order?: number }) {
  const details = [
    ["Nama panggilan", p.nickname],
    [
      "Jenis kelamin",
      p.gender === "M" ? "Laki-laki" : p.gender ? "Perempuan" : "",
    ],
    ["Lahir", [p.birthplace, displayDate(p.birth)].filter(Boolean).join(", ")],
    ["Urutan lahir", order && `Anak ke-${order}`],
    ["Wafat", p.deceased && (displayDate(p.death) || "Ya")],
    ["Lokasi makam", p.burial],
    ["Domisili", p.city],
    ["Pekerjaan", p.work],
    ["Pendidikan", p.education],
    ["Nomor HP", p.phone],
    ["Email", p.email],
    ["Cerita singkat", p.bio],
  ].filter(([, value]) => value);
  return details.length ? (
    <>
      <Separator />
      <section>
        <h3>Informasi pribadi</h3>
        <dl>
          {details.map(([title, value]) => (
            <div key={String(title)}>
              <dt>{title}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  ) : null;
}

export default function Profile({
  tree,
  person: p,
  admin,
  edit,
  add,
  go,
  commit,
  locate,
  access,
  branches,
  chooseBranch,
  pickBranch,
  mine,
  showRoute,
}: {
  tree: Tree;
  person: Person;
  admin: boolean;
  edit?: () => void;
  add: () => void;
  access?: () => void;
  locate?: () => void;
  branches: BranchIndex;
  chooseBranch: (id: string) => void;
  pickBranch: () => void;
  mine?: Person;
  showRoute: (ids: string[], title: string) => void;
  go: (id: string) => void;
  commit: (operation: FamilyOperation) => Promise<void>;
}) {
  const [confirm, setConfirm] = useState<FamilyOperation>();
  const choices = [...branches.choices.values()].filter((c) =>
    c.roots.includes(p.id),
  );
  const kin = useMemo(
    () =>
      mine && mine.id !== p.id ? explainConnection(tree, mine.id, p.id) : null,
    [tree, mine, p.id],
  );
  const ranks = useMemo(() => birthRanks(tree), [tree]);
  const relatives = sortChildren(tree.relations.filter(
    (r) => r.from === p.id || r.to === p.id,
  ), r => r.type === "birth" && r.from === p.id ? r.to : "", ranks);
  const remove = confirm?.type === "delete-person";
  const relativeId = confirm?.type === "unlink-relation" ? other(confirm.relations[0], p.id) : "";
  const dates = years(p);
  const whatsapp = whatsappLink(p);
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(
        `${location.origin}/?anggota=${p.id}`,
      );
      toast.success(
        "Tautan profil disalin. Hanya untuk anggota yang sudah memiliki akses.",
      );
    } catch {
      toast.error("Izinkan akses papan klip untuk menyalin tautan.");
    }
  }
  return (
    <div className="profile">
      <header className="profile-heading">
        <DialogTitle>Profil anggota</DialogTitle>
        <Menu>
          <Trigger
            render={<Button variant="ghost" size="icon" />}
            aria-label="Opsi profil"
            title="Opsi profil"
          >
            <Ellipsis />
          </Trigger>
          <Content align="end" className="profile-menu">
            <Group>
              {locate && (
                <Item onClick={locate}>
                  <Network />
                  Lihat di pohon
                </Item>
              )}
              <Item onClick={copyLink}>
                <Link />
                Salin tautan profil
              </Item>
              {access && (
                <Item onClick={access}>
                  <Shield />
                  Undangan & akses
                </Item>
              )}
            </Group>
            {admin && (
              <>
                <Divider />
                <Group>
                  <Item variant="destructive" onClick={() => setConfirm({ type: "delete-person", person: p, relations: relatives })}>
                    <Trash2 />
                    Hapus anggota
                  </Item>
                </Group>
              </>
            )}
          </Content>
        </Menu>
      </header>
      <div className="profile-identity">
        <ProfilePhoto key={p.photo} person={p} />
        <div>
          <h2>{memorialName(tree, p)}</h2>
          {dates && <p>{dates}</p>}
          {kin && (
            <>
              <strong>
                {kin.title} Anda{kin.origin}
              </strong>
              {kin.detail && <p>{kin.detail}</p>}
              <Button
                className="profile-route"
                variant="link"
                onClick={() => showRoute(kin.ids, kin.title)}
              >
                <Route data-icon="inline-start" />
                Lihat hubungan
              </Button>
            </>
          )}
        </div>
      </div>
      {kin && <Salutations options={kin.options} />}
      <ProfileDetails person={p} order={ranks.get(p.id)?.order} />
      {relatives.length > 0 && (
        <>
          <Separator />
          <section>
            <h3>Keluarga terdekat</h3>
            {relatives.map((r) => {
              const relative = tree.people.find(
                (item) => item.id === other(r, p.id),
              )!;
              const order = r.type === "birth" && r.from === p.id && ranks.get(r.to)?.order;
              return (
                <div className="relative-row" key={relative.id}>
                  <button onClick={() => go(relative.id)}>
                    <Portrait person={relative} />
                    <span>
                      {relative.name}
                      <small>{order ? `Anak ke-${order}` : label(r, relative)}</small>
                    </span>
                  </button>
                  {admin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Lepas hubungan dengan ${relative.name}`}
                      title="Lepas hubungan"
                      onClick={() => setConfirm({ type: "unlink-relation", relations: relatives.filter(r => other(r, p.id) === relative.id) })}
                    >
                      <Unlink />
                    </Button>
                  )}
                </div>
              );
            })}
          </section>
        </>
      )}
      {(choices.length > 0 || whatsapp || admin || edit) && <Separator />}
      {choices.length > 0 && (
        <Button
          className="profile-branch"
          variant="ghost"
          aria-label="Fokus cabang keluarga"
          onClick={() =>
            choices.length === 1 ? chooseBranch(choices[0].id) : pickBranch()
          }
        >
          <GitBranch data-icon="inline-start" />
          <span>Fokus cabang keluarga</span>
          {choices.length === 1 && (
            <small>{branches.members(choices[0]).size} anggota</small>
          )}
          <ChevronRight data-icon="inline-end" />
        </Button>
      )}
      {whatsapp && (
        <a
          data-slot="button"
          className={cn(buttonVariants({ variant: "outline" }), "border")}
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle data-icon="inline-start" />
          Chat WhatsApp
        </a>
      )}
      {(admin || edit) && (
        <div className="profile-actions">
          {admin && (
            <Button onClick={add}>
              <Plus data-icon="inline-start" />
              Tambah kerabat
            </Button>
          )}
          {edit && (
            <Button variant={admin ? "outline" : "default"} onClick={edit}>
              <Pencil data-icon="inline-start" />
              {admin ? "Edit" : "Edit profil saya"}
            </Button>
          )}
        </div>
      )}
      {admin && (
        <Dialog
          open={!!confirm}
          onOpenChange={(open) => {
            if (!open) setConfirm(undefined);
          }}
        >
          {confirm && (
            <DialogContent className="popup" showCloseButton={false}>
              <DialogTitle>
                {remove ? "Hapus anggota?" : "Lepas hubungan?"}
              </DialogTitle>
              <p>
                {remove
                  ? `${p.name} beserta semua hubungannya akan dihapus.`
                  : `Hubungan ${p.name} dengan ${tree.people.find((a) => a.id === relativeId)?.name} akan dilepas.`}
              </p>
              <div className="row justify-end">
                <Button variant="outline" onClick={() => setConfirm(undefined)}>
                  Batal
                </Button>
                <Button
                  variant="destructive"
                  onClick={() =>
                    void commit(confirm).finally(() => setConfirm(undefined))
                  }
                >
                  {remove ? "Hapus" : "Lepas"}
                </Button>
              </div>
            </DialogContent>
          )}
        </Dialog>
      )}
    </div>
  );
}
