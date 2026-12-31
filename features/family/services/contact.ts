import type { Person } from "../data/family-validation"
import { parseMobile } from "../data/member-validation"

export function mobileNumber(value: string) {
  return parseMobile(value, value.startsWith("+") ? undefined : "ID")?.number
}

export function whatsappLink(person: Person) {
  const number = !person.deceased && mobileNumber(person.phone)
  if (!number) return
  return `https://wa.me/${number.slice(1)}`
}
