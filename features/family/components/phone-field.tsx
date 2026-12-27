import { useController, type Control } from "react-hook-form"
import { getCountries, getCountryCallingCode, type CountryCode } from "libphonenumber-js/max"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Lookup } from "./choice"
import type { Person } from "../data/family-validation"
import { phoneFields, type MemberFields } from "../data/member-validation"

const regions = new Intl.DisplayNames("id", { type: "region" })
const byName = new Intl.Collator("id")
const countries = getCountries().map(code => ({
  value: code, label: `${regions.of(code) ?? code} (+${getCountryCallingCode(code)})`, search: code,
})).sort((a, b) => byName.compare(a.label, b.label))

function flag(country: CountryCode) {
  return String.fromCodePoint(...Array.from(country, c => 127397 + c.charCodeAt(0)))
}

export default function PhoneField({ control }: { control: Control<MemberFields, unknown, Person> }) {
  const { field: country } = useController({ control, name: "country" })
  const { field, fieldState: { error } } = useController({ control, name: "phone" })
  const indonesia = country.value === "ID"
  return <Field data-invalid={!!error}>
    <FieldLabel htmlFor="phone">Nomor HP</FieldLabel>
    <div className="phone-fields">
      <Lookup title="Kode negara" placeholder="Cari negara atau kode" items={countries}
        value={country.value} onBlur={country.onBlur} onChange={code => {
          country.onChange(code)
          if (field.value) field.onChange(field.value)
        }}>
        {flag(country.value)} +{getCountryCallingCode(country.value)}
      </Lookup>
      <Input id="phone" type="tel" autoComplete="tel-national" inputMode="tel"
        aria-invalid={!!error} aria-describedby={error ? "phone-error" : "phone-hint"}
        placeholder={indonesia ? "812 3456 7890" : "Nomor tanpa kode negara"}
        {...field} onChange={e => {
          const value = e.target.value
          if (value.trimStart().startsWith("+")) {
            const split = phoneFields(value.trim())
            if (split.phone !== value.trim()) {
              country.onChange(split.country)
              field.onChange(split.phone)
              return
            }
          }
          field.onChange(value)
        }} />
    </div>
    {!error && <small id="phone-hint">{indonesia
      ? "Boleh diawali 0, misalnya 0812 3456 7890."
      : `Gunakan nomor HP ${regions.of(country.value)} tanpa kode negara.`}</small>}
    <FieldError id="phone-error">{error?.message}</FieldError>
  </Field>
}
