import { blank, treeSchema, type Person, type Relation } from "../features/family/data/family-validation"

const entries: [string, Person["gender"], string, string, string, string?][] = [
  ["Hadi Pratama", "M", "1942", "Yogyakarta", "Guru", "2021"],
  ["Siti Aminah", "F", "1948", "Yogyakarta", "Penjahit"],
  ["Budi Pratama", "M", "1970", "Bandung", "Arsitek"],
  ["Dewi Lestari", "F", "1973", "Bandung", "Dokter"],
  ["Agus Santoso", "M", "1974", "Jakarta", "Wiraswasta"],
  ["Rina Pratama", "F", "1976", "Jakarta", "Dosen"],
  ["Alya Pratama", "F", "1997", "Surabaya", "Fotografer"],
  ["Raka Pratama", "M", "2000", "Bandung", "Desainer"],
  ["Nadia Pratama", "F", "2003", "Bandung", "Mahasiswa"],
  ["Dimas Santoso", "M", "1999", "Jakarta", "Insinyur"],
  ["Putri Santoso", "F", "2002", "Semarang", "Ilustrator"],
  ["Arka Santoso", "M", "2018", "Jakarta", "Pelajar"],
]

const relations: Relation[] = []
for (const [a, b, ...kids] of [[1, 2, 3, 6], [3, 4, 7, 8, 9], [5, 6, 10, 11, 12]]) {
  relations.push({ from: String(a), to: String(b), type: "partner" })
  for (const child of kids) for (const parent of [a, b]) {
    relations.push({ from: String(parent), to: String(child), type: "birth" })
  }
}
export const example = treeSchema.parse({
  title: "Keluarga Pratama", relations,
  people: entries.map(([name, gender, birth, city, work, death], i) => ({
    ...blank, id: String(i + 1), name, nickname: name.split(" ")[0],
    gender, birth, city, work, deceased: !!death, death: death ?? "",
    birthplace: i < 6 ? "Yogyakarta" : city,
  })),
})
