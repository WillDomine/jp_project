import z from "zod";
import { idSchema } from "./common";

const emailSchema = z.string().email();
const usernameSchema = z.string().min(3).max(32);

export const registerSchema = z.object({
  username: usernameSchema,
  email: emailSchema,
  password: z.string().min(8),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1),
});

export const userSchema = z.object({
  id: idSchema,
  username: usernameSchema,
  email: emailSchema,
});

export type Register = z.infer<typeof registerSchema>;
export type Login = z.infer<typeof loginSchema>;
export type User = z.infer<typeof userSchema>;