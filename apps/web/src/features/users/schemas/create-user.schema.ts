import { z } from "zod";

export const createUserSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Ingresá un correo válido")
    .transform((email) => email.toLowerCase()),
  password: z.string().min(12, "La contraseña debe tener al menos 12 caracteres"),
  roleId: z.string().uuid("Seleccioná un rol válido"),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
