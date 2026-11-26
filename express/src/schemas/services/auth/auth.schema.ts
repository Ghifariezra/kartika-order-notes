import type { z } from "zod";
import { createUserSchema } from "@/schemas/services/users/users.schema.js";

export const signUpSchema = createUserSchema;
export const signInSchema = createUserSchema.pick({ email: true, password: true });

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
