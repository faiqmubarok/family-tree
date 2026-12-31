import { createContext, useContext, useSyncExternalStore } from "react"
import { ChevronDown } from "lucide-react"
import { toast } from "sonner"
import { Field, FieldLabel } from "@/components/ui/field"
import { languages, type Language, type salutations } from "../services/kinship"
import { Choice } from "./choice"

export const LanguageContext = createContext<Language>("Sunda")

function subscribe(update: () => void) {
  window.addEventListener("storage", update)
  return () => window.removeEventListener("storage", update)
}

export function useLanguage(personId: string) {
  const key = `akar:sapaan:v1:${personId}`
  const language = useSyncExternalStore(subscribe, () => {
    try {
      const value = localStorage.getItem(key)
      return languages.find(l => l === value) ?? "Sunda"
    } catch { return "Sunda" }
  }, () => languages[0])
  function change(value: Language) {
    try {
      localStorage.setItem(key, value)
      window.dispatchEvent(new StorageEvent("storage", { key, newValue: value }))
    } catch { toast.error("Pilihan tidak dapat disimpan di peramban ini.") }
  }
  return { language, change }
}

export function LanguageSetting({ language, change }: ReturnType<typeof useLanguage>) {
  return <Field>
    <FieldLabel htmlFor="language">Bahasa sapaan utama</FieldLabel>
    <Choice id="language" title="Bahasa sapaan utama" value={language} onChange={change}
      items={languages.map(value => ({ value, label: value }))} />
    <small>Berlaku untuk profil, pencarian hubungan, dan ucapan ulang tahun di perangkat ini.</small>
  </Field>
}

export function Salutations({ options, from }: { options: ReturnType<typeof salutations>; from?: string }) {
  const language = useContext(LanguageContext)
  if (!options) return null
  const primary = options[language][0] ?? options.Indonesia[0] ?? options.Sunda[0]
  if (!primary) return null
  return <details className="salutations">
    <summary>
      <span><small>{from ? `Sapaan dari ${from}` : "Sapaan untuk Anda"}</small>{primary}</span>
      <ChevronDown aria-hidden />
    </summary>
    {options.note && <p>{options.note}</p>}
    <dl>{languages.map(l => options[l].length > 0 && <div key={l}>
      <dt>{l}</dt><dd>{options[l].join(" · ")}</dd>
    </div>)}</dl>
  </details>
}
