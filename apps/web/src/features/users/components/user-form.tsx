"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";

import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/form-field";
import { Input } from "@/shared/ui/input";
import { Select } from "@/shared/ui/select";

import { createUserSchema, type CreateUserInput } from "../schemas/create-user.schema";
import { updateUserSchema, type UpdateUserInput } from "../schemas/update-user.schema";
import type { UserRoleOption, UserSummary } from "../services/users.service";
import { mergeUserRoleOptions } from "../utils/role-options";

type CreateProps = {
  mode: "create";
  roles: UserRoleOption[];
  isPending: boolean;
  errorMessage?: string;
  onSubmit: (input: CreateUserInput) => Promise<unknown>;
  onCancel: () => void;
};

type EditProps = {
  mode: "edit";
  user: UserSummary;
  roles: UserRoleOption[];
  isPending: boolean;
  isSelf: boolean;
  errorMessage?: string;
  onSubmit: (input: UpdateUserInput) => Promise<unknown>;
  onCancel: () => void;
};

export type UserFormProps = CreateProps | EditProps;

export function UserForm(props: UserFormProps) {
  if (props.mode === "create") return <CreateUserFields {...props} />;
  return <EditUserFields {...props} />;
}

function CreateUserFields(props: CreateProps) {
  const { formState: { errors }, handleSubmit, register } = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { email: "", password: "", roleId: "" },
  });

  return (
    <form className="form-stack" noValidate onSubmit={handleSubmit((input) => props.onSubmit(input))}>
      <FormField id="user-email" label="Correo electrónico" error={errors.email?.message}>
        <Input id="user-email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} {...register("email")} />
      </FormField>
      <FormField id="user-password" label="Contraseña" error={errors.password?.message}>
        <Input id="user-password" type="password" autoComplete="new-password" aria-invalid={Boolean(errors.password)} {...register("password")} />
      </FormField>
      <RoleSelectField id="user-role" roles={props.roles} includePlaceholder error={errors.roleId?.message} registration={register("roleId")} />
      {props.errorMessage ? <p role="alert" className="form-error">{props.errorMessage}</p> : null}
      <FormActions submitLabel={props.isPending ? "Creando usuario…" : "Crear usuario"} disableSubmit={props.isPending || props.roles.length === 0} isPending={props.isPending} onCancel={props.onCancel} />
    </form>
  );
}

function EditUserFields(props: EditProps) {
  const { user, roles, isPending, isSelf, errorMessage, onSubmit, onCancel } = props;
  const options = useMemo(() => mergeUserRoleOptions(roles, user.role), [roles, user.role]);
  const { formState: { errors, isDirty }, handleSubmit, register, reset } = useForm<UpdateUserInput>({
    resolver: zodResolver(updateUserSchema),
    defaultValues: { roleId: user.role.id, isActive: user.isActive },
  });

  useEffect(() => {
    reset({ roleId: user.role.id, isActive: user.isActive });
  }, [user.id, user.isActive, user.role.id, reset]);

  return (
    <form className="form-stack" noValidate onSubmit={handleSubmit((input) => onSubmit(input))}>
      <div className="form-field">
        <span className="readonly-label">Correo electrónico</span>
        <p className="readonly-value">{user.email}</p>
      </div>
      <RoleSelectField id="user-role" roles={options} error={errors.roleId?.message} registration={register("roleId")} />
      <fieldset className="checkbox-field" disabled={isSelf}>
        <label htmlFor="user-active">
          <input id="user-active" type="checkbox" {...register("isActive")} />
          Usuario activo
        </label>
      </fieldset>
      {isSelf ? <p className="field-hint">No podés desactivar tu propia cuenta.</p> : null}
      {errorMessage ? <p role="alert" className="form-error">{errorMessage}</p> : null}
      <FormActions submitLabel={isPending ? "Guardando…" : "Guardar cambios"} disableSubmit={isPending || !isDirty || options.length === 0} isPending={isPending} onCancel={onCancel} />
    </form>
  );
}

function RoleSelectField(props: {
  id: string;
  roles: UserRoleOption[];
  includePlaceholder?: boolean;
  error?: string;
  registration: UseFormRegisterReturn;
}) {
  return (
    <FormField id={props.id} label="Rol" error={props.error}>
      <Select id={props.id} aria-invalid={Boolean(props.error)} {...props.registration}>
        {props.includePlaceholder ? <option value="">Seleccioná un rol</option> : null}
        {props.roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
      </Select>
    </FormField>
  );
}

function FormActions(props: {
  submitLabel: string;
  disableSubmit: boolean;
  isPending: boolean;
  onCancel: () => void;
}) {
  return (
    <div className="form-actions">
      <Button type="submit" disabled={props.disableSubmit}>{props.submitLabel}</Button>
      <Button type="button" className="button-secondary" onClick={props.onCancel} disabled={props.isPending}>Cancelar</Button>
    </div>
  );
}
