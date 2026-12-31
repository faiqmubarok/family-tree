import { useState } from "react"
import Image from "next/image"
import { Mars, Venus } from "lucide-react"
import type { Person } from "../data/family-validation"

export function photoUrl(photo: string) {
  return `/api/photo?id=${photo}`
}

export function Portrait({ person, badge = false, onFailure }: { person: Person; badge?: boolean; onFailure?: () => void }) {
  const [failed, setFailed] = useState("")
  const url = person.photo ? photoUrl(person.photo) : ""
  return <span className="portrait" data-gender={person.gender}>
    {url && url !== failed ? <Image src={url} alt="" unoptimized width={144} height={144}
      draggable={false} onError={() => { setFailed(url); onFailure?.() }} />
      : person.name.split(" ").slice(0, 2).map(n => n.charAt(0)).join("").toUpperCase()}
    {badge && person.gender && <span className="gender" aria-label={person.gender === "M" ? "Laki-laki" : "Perempuan"}>
      {person.gender === "M" ? <Mars /> : <Venus />}
    </span>}
  </span>
}
