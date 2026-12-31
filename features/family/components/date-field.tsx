import { useState } from "react"
import { useController, type Control } from "react-hook-form"
import { addMonths, format, parseISO, startOfMonth } from "date-fns"
import { id } from "react-day-picker/locale/id"
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react"
import { Choice, Lookup } from "./choice"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { todayISO, type Person } from "../data/family-validation"
import type { MemberFields } from "../data/member-validation"
import { displayDate } from "../services/dates"

function DateChoices({ value, earliest, choose }: {
  value: string; earliest?: string; choose: (next: string) => void
}) {
  const today = parseISO(todayISO())
  const first = earliest && /^\d{4}$/.test(earliest) && Number(earliest) > 0 && Number(earliest) <= today.getFullYear()
    ? parseISO(earliest) : parseISO("1500-01-01")
  const date = value ? parseISO(value) : undefined
  const [month, setMonth] = useState(date && date < first ? first : date ?? today)
  const monthItems = Array.from({ length: 12 }, (_, i) => new Date(month.getFullYear(), i, 1))
    .filter(d => d >= startOfMonth(first) && d <= today)
    .map(d => ({ value: String(d.getMonth()), label: format(d, "MMM", { locale: id }) }))
  const yearItems = Array.from({ length: today.getFullYear() - first.getFullYear() + 1 }, (_, i) => {
    const year = String(today.getFullYear() - i)
    return { value: year, label: year }
  })
  return <>
    <div className="calendar-fields">
      <Button type="button" size="icon" variant="ghost" aria-label="Bulan sebelumnya"
        disabled={startOfMonth(month) <= startOfMonth(first)} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft /></Button>
      <Choice title="Pilih bulan" value={String(month.getMonth())} items={monthItems}
        onChange={v => setMonth(new Date(month.getFullYear(), Number(v), 1))} />
      <Lookup title="Pilih tahun" placeholder="Cari tahun" value={String(month.getFullYear())} items={yearItems}
        onChange={v => {
          const next = new Date(Number(v), month.getMonth(), 1)
          setMonth(next < first ? first : next > today ? today : next)
        }} />
      <Button type="button" size="icon" variant="ghost" aria-label="Bulan berikutnya"
        disabled={startOfMonth(month) >= startOfMonth(today)} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight /></Button>
    </div>
    <Calendar mode="single" locale={id} hideNavigation classNames={{ month_caption: "sr-only" }}
      month={month} onMonthChange={setMonth} startMonth={first} endMonth={today}
      disabled={[{ after: today }, { before: first }]} showOutsideDays={false}
      selected={value.length === 10 ? date : undefined} required
      onSelect={day => choose(format(day, "yyyy-MM-dd"))} />
    {value && <Button type="button" variant="ghost" onClick={() => choose("")}>Kosongkan</Button>}
  </>
}

export default function DateField({ control, earliest }: {
  control: Control<MemberFields, unknown, Person>; earliest?: string
}) {
  const name = "death"
  const [open, setOpen] = useState(false)
  const { field: { ref, value, onBlur, onChange }, fieldState: { error } } = useController({ control, name })
  const title = "Tanggal wafat"
  return <Field data-invalid={!!error}>
    <FieldLabel htmlFor={name}>{title}</FieldLabel>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger id={name} ref={ref} onBlur={onBlur}
        aria-invalid={!!error} aria-describedby={error ? `${name}-error` : undefined}
        render={<Button type="button" variant="outline" className="date-trigger" />}>
        <span data-empty={!value}>{displayDate(value) || "Pilih tanggal"}</span><CalendarDays />
      </PopoverTrigger>
      <PopoverContent className="date-popup" aria-label={title}>
        {open && <DateChoices value={value} earliest={earliest} choose={next => {
          onChange(next)
          setOpen(false)
        }} />}
      </PopoverContent>
    </Popover>
    <FieldError id={`${name}-error`}>{error?.message}</FieldError>
  </Field>
}
