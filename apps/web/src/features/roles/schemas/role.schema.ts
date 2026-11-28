import { z } from "zod";

const permissionIds = z
  .array(z.uuid("Permiso inválido"))
  .max(100, "No podés asignar más de 100 permisos")
  .refine((ids) => new Set(ids).size === ids.length, "No puede haber permisos repetidos");

export const createRoleSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres").max(80),
  permissionIds,
});

export const editRoleSchema = createRoleSchema.extend({ isActive: z.boolean() });

export type CreateRoleInput = z.infer<typeof createRoleSchema>;
export type EditRoleInput = z.infer<typeof editRoleSchema>;
export type RolePatch = Partial<EditRoleInput>;
