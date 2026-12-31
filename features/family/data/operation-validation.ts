import { z } from "zod"
import { personSchema, profileFields, relationSchema, updateSchema, type Person, type Snapshot } from "./family-validation"

const { id, deceased, death, burial, photo, position, birthOrder, lineage, fatherName } = personSchema.shape
const fields = z.object({ ...profileFields.shape, deceased, death, burial, photo, birthOrder, lineage, fatherName }).keyof()
const scalar = z.union([z.string().max(3000), z.boolean()])
const changes = z.partialRecord(fields, z.strictObject({ before: scalar, after: scalar }))
export type Changes = z.infer<typeof changes>
export type Conflict = { field: z.infer<typeof fields>; current: string | boolean; before: string | boolean; after: string | boolean }
export function diffPerson(before: Person, after: Person) {
  const changes: Changes = {}
  for (const field of fields.options) {
    if (before[field] !== after[field]) changes[field] = { before: before[field], after: after[field] }
  }
  return changes
}

const point = position.unwrap().nullable()
const move = { personId: id, before: point, after: point }
const edges = z.array(relationSchema).max(5000)
const link = {
  anchorId: id.or(z.literal("")), choice: z.enum(["child", "parent", "partner", "former", "sibling"]),
  kind: z.enum(["birth", "step", "adopt"]), secondParentId: id.or(z.literal("")),
}
const reviewed = z.array(id).max(5000).optional()
const title = updateSchema.shape.tree.shape.title
const edit = z.strictObject({ type: z.literal("update-person"), personId: id, changes })
export const operationSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("add-person"), person: personSchema, ...link, reviewed }),
  edit,
  z.strictObject({ type: z.literal("delete-person"), person: personSchema, relations: edges }),
  z.strictObject({ type: z.literal("restore-person"), person: personSchema, relations: edges, reviewed }),
  z.strictObject({ type: z.literal("link-person"), personId: id, ...link, anchorId: id }),
  z.strictObject({ type: z.literal("unlink-relation"), relations: edges.min(1) }),
  z.strictObject({ type: z.literal("restore-relations"), relations: edges.min(1) }),
  z.strictObject({ type: z.literal("move-person"), ...move }),
  z.strictObject({ type: z.literal("reset-layout"), moves: z.array(z.strictObject(move)).max(5000) }),
  z.strictObject({ type: z.literal("rename-family"), before: title, after: title }),
])
const base = updateSchema.pick({ id: true, revision: true })
export const patchSchema = base.extend({ operation: operationSchema, replay: z.boolean().optional() }).strict()
export const ownPatchSchema = base.extend({ operation: edit, receipt: z.string().max(128).optional() }).strict()
export type FamilyOperation = z.infer<typeof operationSchema>
export type Patch = z.infer<typeof patchSchema>
export type Result = Snapshot & { inverse?: FamilyOperation; summary?: string }
