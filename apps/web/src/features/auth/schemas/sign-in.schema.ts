import { z } from "zod";

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Ingresá un correo válido")
    .transform((email) => email.toLowerCase()),
  password: z.string().min(1, "Ingresá tu contraseña"),
});

export type SignInCredentials = z.infer<typeof signInSchema>;
