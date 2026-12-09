import z from "zod";
import { idSchema } from "./common";

const emailSchema = z.string().trim().toLowerCase().email();
const usernameSchema = z.string().trim().toLowerCase().min(3).max(32).regex(/^[a-z0-9_]+$/, "Letters, numbers, and underscores only");
const nameSchema = z.string().trim().min(1);
const passwordSchema = z.string().min(1)

export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: z.string().min(8),
  first_name: nameSchema.optional(),
  last_name: nameSchema.optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: passwordSchema
});

export const deleteUserSchema = z.object({
  password: passwordSchema
})

export const userSchema = z.object({
  id: idSchema,
  username: usernameSchema,
  email: emailSchema,
  first_name: nameSchema.nullable(),
  last_name: nameSchema.nullable(),
  role: z.enum(["user","admin"])
});

export const updateUserSchema = userSchema.omit({id:true, email:true, role:true}).partial().strict()
  .refine((d) => Object.values(d).some((v) => v !== undefined), {
    message: "Nothing to update",
  });

export const sessionResponseSchema = z.object({
  session_id: idSchema,
  expires_at: z.string().datetime(),
});

export const updateCredentialsSchema = z
  .object({
    current_password: z.string().min(1),
    email: emailSchema.optional(),
    new_password: passwordSchema.optional(),
  })
  .strict()
  .refine((d) => d.email !== undefined || d.new_password !== undefined, {
    message: "Nothing to update",
  });

export { idSchema, type Id } from "./common";
export * from "./pathway";

export type SessionResponse = z.infer<typeof sessionResponseSchema>;
export type Register = z.infer<typeof registerSchema>;
export type Login = z.infer<typeof loginSchema>;
export type User = z.infer<typeof userSchema>;
export type UpdateUser = z.infer<typeof updateUserSchema>;
export type DeleteUser = z.infer<typeof deleteUserSchema>;
export type UpdateCredentials = z.infer<typeof updateCredentialsSchema>;
