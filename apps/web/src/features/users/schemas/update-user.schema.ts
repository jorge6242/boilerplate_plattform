import { z } from "zod";

export const updateUserSchema = z.object({
  roleId: z.string().uuid("Seleccioná un rol válido"),
  isActive: z.boolean(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type UpdateUserPatch = Partial<UpdateUserInput>;
