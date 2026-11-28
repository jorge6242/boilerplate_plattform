"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/form-field";
import { Input } from "@/shared/ui/input";

import {
  editRoleSchema,
  type CreateRoleInput,
  type EditRoleInput,
} from "../schemas/role.schema";
import type { Permission, RoleSummary } from "../services/roles.service";
import { PermissionSelector } from "./permission-selector";

type CreateProps = {
  mode: "create";
  permissions: Permission[];
  isPending: boolean;
  errorMessage?: string;
  onSubmit: (input: CreateRoleInput) => Promise<unknown>;
  onCancel: () => void;
};

type EditProps = {
  mode: "edit";
  role: RoleSummary;
  permissions: Permission[];
  isPending: boolean;
  errorMessage?: string;
  onSubmit: (input: EditRoleInput) => Promise<unknown>;
  onCancel: () => void;
};

export type RoleFormProps = CreateProps | EditProps;

export function RoleForm(props: RoleFormProps) {
  if (props.mode === "create") return <CreateRoleForm {...props} />;
  return <EditRoleForm {...props} />;
}

function CreateRoleForm(props: CreateProps) {
  const form = useForm<EditRoleInput>({
    resolver: zodResolver(editRoleSchema),
    defaultValues: { name: "", permissionIds: [], isActive: true },
  });
  const submit = form.handleSubmit(({ name, permissionIds }) =>
    props.onSubmit({ name, permissionIds }).then(() => form.reset()),
  );

  return (
    <RoleFields
      form={form}
      permissions={props.permissions}
      isPending={props.isPending}
      errorMessage={props.errorMessage}
      submitLabel="Crear rol"
      onSubmit={submit}
      onCancel={props.onCancel}
    />
  );
}

function EditRoleForm(props: EditProps) {
  const defaults = useMemo(
    () => getEditDefaults(props.role, props.permissions),
    [props.role, props.permissions],
  );
  const form = useForm<EditRoleInput>({ resolver: zodResolver(editRoleSchema), defaultValues: defaults });
  useEffect(() => form.reset(defaults), [defaults, form]);

  return (
    <RoleFields
      form={form}
      permissions={props.permissions}
      isPending={props.isPending}
      errorMessage={props.errorMessage}
      submitLabel="Guardar cambios"
      onSubmit={form.handleSubmit(props.onSubmit)}
      onCancel={props.onCancel}
      showActive
      requireDirty
    />
  );
}

type RoleFieldsProps = {
  form: ReturnType<typeof useForm<EditRoleInput>>;
  permissions: Permission[];
  isPending: boolean;
  errorMessage?: string;
  submitLabel: string;
  onSubmit: () => void;
  onCancel: () => void;
  showActive?: boolean;
  requireDirty?: boolean;
};

function RoleFields(props: RoleFieldsProps) {
  const { errors, isDirty } = props.form.formState;

  return (
    <form className="form-stack" noValidate onSubmit={props.onSubmit}>
      <FormField id="role-name" label="Nombre" error={errors.name?.message}>
        <Input id="role-name" aria-invalid={Boolean(errors.name)} {...props.form.register("name")} />
      </FormField>
      <Controller
        name="permissionIds"
        control={props.form.control}
        render={({ field }) => (
          <PermissionSelector
            permissions={props.permissions}
            selectedIds={field.value}
            onChange={field.onChange}
            disabled={props.isPending}
          />
        )}
      />
      {props.showActive ? (
        <fieldset className="checkbox-field" disabled={props.isPending}>
          <label htmlFor="role-active">
            <input id="role-active" type="checkbox" {...props.form.register("isActive")} />
            Rol activo
          </label>
        </fieldset>
      ) : null}
      {props.errorMessage ? <p role="alert" className="form-error">{props.errorMessage}</p> : null}
      <div className="form-actions">
        <Button type="submit" disabled={props.isPending || (props.requireDirty && !isDirty)}>
          {props.isPending ? "Guardando…" : props.submitLabel}
        </Button>
        <Button type="button" className="button-secondary" disabled={props.isPending} onClick={props.onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}

function getEditDefaults(role: RoleSummary, permissions: Permission[]): EditRoleInput {
  const permissionIds = permissions
    .filter((permission) => role.permissions.includes(permission.key))
    .map((permission) => permission.id);
  return { name: role.name, permissionIds, isActive: role.isActive };
}
