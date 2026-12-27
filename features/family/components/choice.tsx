import { useId, useMemo, type ReactNode } from "react"
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList, ComboboxTrigger } from "@/components/ui/combobox"
import { Field, FieldLabel } from "@/components/ui/field"
import type { Person } from "../data/family-validation"
import { years } from "../services/graph"
import { Portrait } from "./portrait"

type Item<T extends string> = { value: T; label: string; search?: string; detail?: string; person?: Person }
type Props<T extends string> = {
  title: string; id?: string; value: T; items: Item<T>[]; onChange: (value: T) => void; onBlur?: () => void
}

export function Choice<T extends string>({ id, title, value, items, onChange, onBlur }: Props<T>) {
  return <Select<T> items={items} value={value} onValueChange={v => { if (v !== null) onChange(v) }}>
    <SelectTrigger className="choice" id={id} aria-label={title} onBlur={onBlur}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent alignItemWithTrigger={false}>
      <SelectGroup>{items.map(item => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}</SelectGroup>
    </SelectContent>
  </Select>
}

export function Lookup<T extends string>({ id, title, items, value, onChange, onBlur, children, placeholder }: Props<T> & {
  children?: ReactNode; placeholder: string
}) {
  const selected = items.find(item => item.value === value)
  return <Combobox<Item<T>> items={items} autoHighlight value={selected ?? null}
    itemToStringLabel={item => item.label} isItemEqualToValue={(a,b) => a.value === b.value}
    filter={(item: Item<T>, term) => `${item.label} ${item.search ?? ""}`.toLowerCase().includes(term.trim().toLowerCase())}
    onValueChange={item => { if (item) onChange(item.value) }}>
    <ComboboxTrigger id={id} className="choice" aria-label={title} onBlur={onBlur}>
      <span className="truncate">{children ?? selected?.label ?? placeholder}</span>
    </ComboboxTrigger>
    <ComboboxContent className="lookup" align="start">
      <ComboboxInput aria-label={placeholder} placeholder={placeholder} showTrigger={false} />
      <ComboboxEmpty>Tidak ada hasil.</ComboboxEmpty>
      <ComboboxList>{(item: Item<T>) =>
        <ComboboxItem key={item.value} value={item}>
          {item.person && <Portrait person={item.person} />}
          <span className="min-w-0 truncate">{item.label}{item.detail && <small>{item.detail}</small>}</span>
        </ComboboxItem>}</ComboboxList>
    </ComboboxContent>
  </Combobox>
}

export function PersonSelect({ title, value, people, onChange, empty = "Pilih anggota" }: {
  title: string; value: string; people: Person[]; onChange: (id: string) => void; empty?: string
}) {
  const id = useId()
  const items = useMemo(() => [{ value: "", label: empty }, ...people.map(person => ({
    value: person.id, label: person.name, person, search: `${person.nickname} ${person.city} ${person.birth}`,
    detail: [years(person), person.city].filter(Boolean).join(" · "),
  }))], [people, empty])
  return <Field>
    <FieldLabel htmlFor={id}>{title}</FieldLabel>
    <Lookup {...{ title, value, items, onChange, id }} placeholder="Cari nama, kota, atau tahun" />
  </Field>
}
