import { z } from "zod";

export const idSchema = z.string().uuid();
export type Id = z.infer<typeof idSchema>;

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type Pagination = z.infer<typeof paginationSchema>;

// trim -> NFKC -> length check. Written with pipe so it works on zod v3 and v4.
export const text = (max: number) =>
  z
    .string()
    .trim()
    .transform((s) => s.normalize("NFKC"))
    .pipe(z.string().min(1).max(max));