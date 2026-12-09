import z from "zod";
import { idSchema } from "./common";

// ---------- building blocks ----------

// trim -> NFKC -> length check. Written with pipe so it works on zod v3 and v4.
const text = (max: number) =>
  z
    .string()
    .trim()
    .transform((s) => s.normalize("NFKC"))
    .pipe(z.string().min(1).max(max));

const optionalText = (max: number) => text(max).nullable().optional();

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers, and hyphens only");

export const levelSchema = z.enum(["N5", "N4", "N3", "N2", "N1"]);
export const statusSchema = z.enum(["draft", "published"]);
export const itemTypeSchema = z.enum(["word", "sentence"]);
export const colorSchema = z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Use a hex color like #4F46E5");

// Kana, digits, Latin letters, spaces, and punctuation. No kanji.
const READING = /^[\u3040-\u30FF0-9A-Za-z\s。、！？「」『』～…・.,!?'"\-~:;()]+$/;
export const readingSchema = text(500).refine((s) => READING.test(s), {
  message: "Reading must be kana, digits, Latin letters, or punctuation (no kanji)",
});

const nonEmpty = (d: object) => Object.values(d).some((v) => v !== undefined);
const nothing = { message: "Nothing to update" };

// ---------- curriculums ----------

export const curriculumCreateSchema = z.object({
  slug: slugSchema.optional(), // auto-generated from the title when omitted
  title: text(255),
  description: optionalText(2000),
  level: levelSchema.nullable().optional(),
  color: colorSchema.optional(),
});

export const curriculumUpdateSchema = curriculumCreateSchema
  .omit({ slug: true }) // slugs are immutable
  .extend({
    status: statusSchema.optional(),
    position: z.number().int().min(0).optional(),
  })
  .partial()
  .strict()
  .refine(nonEmpty, nothing);

// ---------- lessons ----------

export const lessonCreateSchema = z.object({
  slug: slugSchema.optional(),
  title: text(255),
  unit_title: optionalText(255),
  goal: optionalText(1000),
});

export const lessonUpdateSchema = lessonCreateSchema
  .omit({ slug: true })
  .extend({ position: z.number().int().min(0).optional() })
  .partial()
  .strict()
  .refine(nonEmpty, nothing);

// ---------- items ----------

export const itemCreateSchema = z.object({
  type: itemTypeSchema,
  text: text(500),
  reading: readingSchema,
  meaning: text(500),
  notes: optionalText(2000),
});

export const itemUpdateSchema = itemCreateSchema
  .extend({ position: z.number().int().min(0).optional() })
  .partial()
  .strict()
  .refine(nonEmpty, nothing);

// ---------- reorder and delete ----------

export const reorderSchema = z
  .object({ ids: z.array(idSchema).min(1).max(500) })
  .strict()
  .refine((d) => new Set(d.ids).size === d.ids.length, {
    message: "Duplicate ids",
    path: ["ids"],
  });

export const deleteCurriculumSchema = z.object({ password: z.string().min(1) }).strict();

// ---------- import (AI-generated JSON) ----------

export const importSchema = z
  .object({
    schema_version: z.literal(1),
    curriculum: curriculumCreateSchema.extend({ slug: slugSchema }), // slug + title required
    lessons: z
      .array(
        lessonCreateSchema.extend({
          items: z.array(itemCreateSchema).min(1).max(100),
        }),
      )
      .min(1)
      .max(100),
  })
  .superRefine((data, ctx) => {
    // Catch duplicates inside the file with exact JSON paths.
    // (Duplicates against existing DB rows are caught by the unique constraints.)
    const lessonSlugs = new Set<string>();
    const words = new Set<string>();

    data.lessons.forEach((lesson, li) => {
      if (lesson.slug) {
        if (lessonSlugs.has(lesson.slug)) {
          ctx.addIssue({ code: "custom", message: "Duplicate lesson slug", path: ["lessons", li, "slug"] });
        }
        lessonSlugs.add(lesson.slug);
      }
      lesson.items.forEach((item, ii) => {
        if (item.type !== "word") return;
        const key = `${item.text}|${item.reading}`;
        if (words.has(key)) {
          ctx.addIssue({
            code: "custom",
            message: "Word already appears earlier in this file",
            path: ["lessons", li, "items", ii, "text"],
          });
        }
        words.add(key);
      });
    });
  });

// ---------- outline (step before generating lessons) ----------

export const outlineSchema = z.object({
  schema_version: z.literal(1),
  curriculum: z.object({ title: text(255), level: levelSchema.nullable().optional() }),
  lessons: z
    .array(
      z.object({
        unit: text(255),
        title: text(255),
        goal: text(1000),
        new_words: z.number().int().min(0).max(50),
      }),
    )
    .min(1)
    .max(200),
});

// ---------- responses ----------

export const itemSchema = z.object({
  id: idSchema,
  position: z.number().int(),
  type: itemTypeSchema,
  text: z.string(),
  reading: z.string(),
  meaning: z.string(),
  notes: z.string().nullable(),
});

export const lessonSummarySchema = z.object({
  id: idSchema,
  slug: z.string(),
  title: z.string(),
  unit_title: z.string().nullable(),
  goal: z.string().nullable(),
  position: z.number().int(),
  completed: z.boolean(),
});

export const lessonSchema = lessonSummarySchema.extend({
  curriculum_id: idSchema,
  items: z.array(itemSchema),
});

export const curriculumSummarySchema = z.object({
  id: idSchema,
  slug: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  level: levelSchema.nullable(),
  color: colorSchema,
  status: statusSchema,
  position: z.number().int(),
});

export const curriculumDetailSchema = curriculumSummarySchema.extend({
  lessons: z.array(lessonSummarySchema),
});

// ---------- types ----------

export type CurriculumCreate = z.infer<typeof curriculumCreateSchema>;
export type CurriculumUpdate = z.infer<typeof curriculumUpdateSchema>;
export type LessonCreate = z.infer<typeof lessonCreateSchema>;
export type LessonUpdate = z.infer<typeof lessonUpdateSchema>;
export type ItemCreate = z.infer<typeof itemCreateSchema>;
export type ItemUpdate = z.infer<typeof itemUpdateSchema>;
export type Reorder = z.infer<typeof reorderSchema>;
export type DeleteCurriculum = z.infer<typeof deleteCurriculumSchema>;
export type PathwayImport = z.infer<typeof importSchema>;
export type Outline = z.infer<typeof outlineSchema>;
export type Item = z.infer<typeof itemSchema>;
export type LessonSummary = z.infer<typeof lessonSummarySchema>;
export type Lesson = z.infer<typeof lessonSchema>;
export type CurriculumSummary = z.infer<typeof curriculumSummarySchema>;
export type CurriculumDetail = z.infer<typeof curriculumDetailSchema>;