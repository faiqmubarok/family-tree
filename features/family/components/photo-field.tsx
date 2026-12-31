import { useRef, useState } from "react";
import Image from "next/image";
import { Crop, Images, Plus, Trash2, Undo2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { photoError, photoHint, photoTypes } from "../data/photo-validation";
import { readPhoto, type PhotoDraft } from "../services/photo-crop";
import { fetchPhoto } from "../api/use-family";
import { photoUrl } from "./portrait";
import PhotoEditor, { PhotoPreview } from "./photo-editor";

type Props = {
  saved: string;
  draft?: PhotoDraft | null;
  change: (draft?: PhotoDraft | null) => void;
  disabled: boolean;
  setReading: (reading: boolean) => void;
};

export default function PhotoField({
  saved,
  draft,
  change,
  disabled,
  setReading,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [editor, setEditor] = useState<PhotoDraft>();
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const hasPhoto = !!draft || (!!saved && draft !== null);
  async function editPhoto() {
    if (draft) return setEditor(draft);
    setReading(true);
    setError("");
    try {
      setEditor(await readPhoto(await fetchPhoto(saved, true)));
    } catch {
      setError("Foto tidak dapat dimuat. Coba lagi.");
    } finally {
      setReading(false);
    }
  }

  async function select(file: File) {
    const message = photoError(file);
    if (message) return setError(message);
    setReading(true);
    setError("");
    try {
      change(await readPhoto(file));
    } catch {
      setError(
        "Foto tidak bisa dibaca. Coba foto lain dengan resolusi lebih kecil.",
      );
    } finally {
      setReading(false);
    }
  }

  const pick = () => input.current?.click();
  const describedBy = error ? "photo-error" : "photo-hint";

  return (
    <Field data-invalid={!!error}>
      <FieldLabel htmlFor="photo">Foto profil</FieldLabel>
      <input
        type="file"
        id="photo"
        ref={input}
        hidden
        disabled={disabled}
        accept={photoTypes.join(",")}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void select(file);
        }}
      />

      {hasPhoto ? (
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="size-36 shrink-0 overflow-hidden rounded-full bg-muted [&>*]:size-full">
            {draft ? (
              <PhotoPreview {...draft} />
            ) : (
              <Image
                unoptimized
                src={photoUrl(saved)}
                width={144}
                height={144}
                alt="Foto profil saat ini"
                className="object-cover"
                onError={() =>
                  setError("Foto tidak dapat ditampilkan. Pilih foto lain.")
                }
              />
            )}
          </div>
          <div className="flex flex-wrap justify-center gap-2 sm:flex-col sm:items-start">
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              onClick={editPhoto}
            >
              <Crop data-icon="inline-start" />
              Atur foto
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              onClick={pick}
              aria-describedby={describedBy}
            >
              <Images data-icon="inline-start" />
              Ganti foto
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={disabled}
              className="text-destructive hover:text-destructive"
              onClick={() => {
                change(null);
                setError("");
              }}
            >
              <Trash2 data-icon="inline-start" />
              Hapus foto
            </Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          data-dragging={dragging}
          aria-describedby={describedBy}
          className="flex w-full cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed border-input p-4 text-left transition-colors hover:border-primary hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 data-[dragging=true]:border-primary data-[dragging=true]:bg-muted"
          onClick={pick}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node))
              setDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files[0];
            if (file && !disabled) void select(file);
          }}
        >
          <span
            className="relative grid size-20 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"
            aria-hidden
          >
            <UserRound className="size-9" />
            <span className="absolute right-0 bottom-0 grid size-7 place-items-center rounded-full bg-primary text-primary-foreground">
              <Plus className="size-4" />
            </span>
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="font-medium">Pilih foto</span>
            <span className="text-sm text-muted-foreground [@media(hover:none)]:hidden">
              atau seret ke sini
            </span>
            <small id="photo-hint" className="text-xs text-muted-foreground">
              {photoHint}
            </small>
          </span>
        </button>
      )}

      {error ? (
        <FieldError id="photo-error">{error}</FieldError>
      ) : (
        hasPhoto && (
          <small id="photo-hint" className="text-xs text-muted-foreground">
            {photoHint}
          </small>
        )
      )}

      {saved && draft !== undefined && (
        <Button
          type="button"
          variant="link"
          disabled={disabled}
          className="self-start px-0"
          onClick={() => {
            change();
            setError("");
          }}
        >
          <Undo2 data-icon="inline-start" />
          Kembalikan foto awal
        </Button>
      )}

      {editor && (
        <PhotoEditor
          source={editor}
          close={() => setEditor(undefined)}
          apply={(next) => {
            change(next);
            setEditor(undefined);
            setError("");
          }}
        />
      )}
    </Field>
  );
}
