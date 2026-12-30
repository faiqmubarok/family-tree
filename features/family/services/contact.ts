import type { Person } from "../data/family-validation"
import { parseMobile } from "../data/member-validation"

export function mobileNumber(value: string) {
  return parseMobile(value, value.startsWith("+") ? undefined : "ID")?.number
}

export function whatsappLink(person: Person, message = "") {
  const number = !person.deceased && mobileNumber(person.phone)
  if (!number) return
  return `https://wa.me/${number.slice(1)}${message ? `?text=${encodeURIComponent(message)}` : ""}`
}

export function greeting(salutation = "") {
  return `Selamat ulang tahun${salutation ? `, ${salutation}` : ""}! 🎉\n\nSemoga senantiasa diberi kesehatan, umur yang berkah, dan kebahagiaan bersama keluarga. Aamiin 🤲`
}

export function birthdays(people: Person[], today: string) {
  const calendar = people.filter(p => !p.deceased && p.birth.length === 10)
    .sort((a, b) => a.birth.slice(5).localeCompare(b.birth.slice(5)))
  // Telusuri tanggal yang benar-benar ada, termasuk saat berganti tahun.
  const upcoming = []
  const date = new Date(today)
  for (let days = 0; days <= 7; days++) {
    const day = date.toISOString().slice(5, 10)
    for (const person of calendar) {
      if (person.birth.slice(5) === day) {
        upcoming.push({ person, days, age: date.getUTCFullYear() - Number(person.birth.slice(0, 4)) })
      }
    }
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return { calendar, upcoming, count: upcoming.filter(item => !item.days).length }
}
