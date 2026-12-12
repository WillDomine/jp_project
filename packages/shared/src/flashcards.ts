import z from "zod";
import { paginationSchema, text } from "./common";

const nonEmpty = (d: object) => Object.values(d).some((v) => v !== undefined);
const nothing = { message: "Nothing to update" };

export const deckCreateSchema = z.object({
  title: text(255),
  description: text(500).nullable().optional(),
  is_public: z.boolean().optional(),
});
export const deckUpdateSchema = deckCreateSchema.partial().strict().refine(nonEmpty, nothing);

export const cardCreateSchema = z.object({ front: text(500), back: text(500) });
export const cardUpdateSchema = cardCreateSchema.partial().strict().refine(nonEmpty, nothing);
export const cardsBulkSchema = z.object({ cards: z.array(cardCreateSchema).min(1).max(200) }).strict();

export const browseQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
});

export type DeckCreate = z.infer<typeof deckCreateSchema>;
export type DeckUpdate = z.infer<typeof deckUpdateSchema>;
export type CardCreate = z.infer<typeof cardCreateSchema>;
export type CardUpdate = z.infer<typeof cardUpdateSchema>;
export type CardsBulk = z.infer<typeof cardsBulkSchema>;
export type BrowseQuery = z.infer<typeof browseQuerySchema>;