const complete = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
const birthday = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", timeZone: "UTC" })

export function displayDate(value: string, withYear = true) {
  if (value.length !== 10) return value
  return (withYear ? complete : birthday).format(new Date(value))
}
