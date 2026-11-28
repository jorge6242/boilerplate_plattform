"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";
import { PageHeader } from "@/shared/ui/page-header";

import { useCreateRole, usePermissions, useRole, useUpdateRole } from "../hooks/use-roles";
import type { CreateRoleInput, EditRoleInput } from "../schemas/role.schema";
import type { Permission } from "../services/roles.service";
import { RoleForm } from "./role-form";

const PERMISSIONS_ERROR = "No pudimos cargar el catálogo de permisos.";
const ROLE_LOAD_ERROR = "No pudimos cargar el rol.";
const CREATE_ERROR = "No pudimos crear el rol. Revisá los datos e intentá nuevamente.";
const UPDATE_ERROR =
  "No pudimos actualizar el rol. Si querés desactivarlo, verificá que no tenga usuarios activos.";

export type RoleEditorViewProps =
  | { mode: "create" }
  | { mode: "edit"; roleId: string };

export function RoleEditorView(props: RoleEditorViewProps) {
  const router = useRouter();
  const session = useAuthSession();
  const permissions = session.data?.permissions ?? [];
  const canRead = permissions.includes("roles:read");
  const canWrite = permissions.includes("roles:write");
  const tenantId = session.data?.tenantId;
  const catalog = usePermissions(tenantId, canRead && canWrite);
  const goBack = () => router.push("/dashboard/roles");

  if (!canRead || !canWrite) {
    return (
      <main className="management-state" role="alert">
        No tenés permiso para gestionar roles.
      </main>
    );
  }

  const title = props.mode === "create" ? "Nuevo rol" : "Editar rol";

  return (
    <RoleEditorLayout title={title}>
      {catalog.isError ? (
        <p role="alert" className="form-error">{PERMISSIONS_ERROR}</p>
      ) : props.mode === "create" ? (
        <CreateRoleBody
          tenantId={tenantId}
          permissions={catalog.data ?? []}
          permissionsPending={catalog.isPending}
          onDone={goBack}
        />
      ) : (
        <EditRoleBody
          tenantId={tenantId}
          roleId={props.roleId}
          permissions={catalog.data ?? []}
          permissionsPending={catalog.isPending}
          onDone={goBack}
        />
      )}
    </RoleEditorLayout>
  );
}

function RoleEditorLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="roles-management" aria-labelledby="role-editor-title">
      <PageHeader
        titleId="role-editor-title"
        title={title}
        breadcrumbs={[
          { label: "Inicio", href: "/dashboard" },
          { label: "Roles", href: "/dashboard/roles" },
          { label: title },
        ]}
      />
      <section className="management-card">{children}</section>
    </main>
  );
}

function CreateRoleBody(props: {
  tenantId: string | undefined;
  permissions: Permission[];
  permissionsPending: boolean;
  onDone: () => void;
}) {
  const create = useCreateRole(props.tenantId);
  const submit = async (input: CreateRoleInput) => {
    await create.mutateAsync(input);
    props.onDone();
  };

  return (
    <RoleForm
      mode="create"
      permissions={props.permissions}
      isPending={create.isPending || props.permissionsPending}
      errorMessage={create.isError ? CREATE_ERROR : undefined}
      onSubmit={submit}
      onCancel={props.onDone}
    />
  );
}

function EditRoleBody(props: {
  tenantId: string | undefined;
  roleId: string;
  permissions: Permission[];
  permissionsPending: boolean;
  onDone: () => void;
}) {
  const target = useRole(props.tenantId, props.roleId, true);
  const update = useUpdateRole(props.tenantId);

  if (target.isPending) return <p role="status">Cargando rol…</p>;
  if (target.isError || !target.data) return <p role="alert" className="form-error">{ROLE_LOAD_ERROR}</p>;

  const submit = async (input: EditRoleInput) => {
    await update.mutateAsync({ id: props.roleId, input });
    props.onDone();
  };

  return (
    <RoleForm
      mode="edit"
      role={target.data}
      permissions={props.permissions}
      isPending={update.isPending || props.permissionsPending}
      errorMessage={update.isError ? UPDATE_ERROR : undefined}
      onSubmit={submit}
      onCancel={props.onDone}
    />
  );
}
