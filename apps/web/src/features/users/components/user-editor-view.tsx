"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";
import { PageHeader } from "@/shared/ui/page-header";

import { useCreateUser, useUpdateUser, useUser, useUserRoleOptions } from "../hooks/use-users";
import type { CreateUserInput } from "../schemas/create-user.schema";
import type { UpdateUserInput } from "../schemas/update-user.schema";
import { UserForm } from "./user-form";

const CREATE_ERROR = "No pudimos crear el usuario. Revisá los datos e intentá nuevamente.";
const UPDATE_ERROR = "No pudimos actualizar el usuario. Revisá los datos e intentá nuevamente.";
const USER_LOAD_ERROR = "No pudimos cargar el usuario.";
const ROLES_LOAD_ERROR = "No pudimos cargar los roles.";

export type UserEditorViewProps =
  | { mode: "create" }
  | { mode: "edit"; userId: string };

export function UserEditorView(props: UserEditorViewProps) {
  const router = useRouter();
  const session = useAuthSession();
  const permissions = session.data?.permissions ?? [];
  const canWrite = permissions.includes("users:write");
  const canRead = permissions.includes("users:read");
  const tenantId = session.data?.tenantId;
  const roles = useUserRoleOptions(tenantId, canWrite);
  const goBack = () => router.push("/dashboard/users");

  if (!canWrite || (props.mode === "edit" && !canRead)) {
    return <main className="management-state" role="alert">No tenés permiso para gestionar usuarios.</main>;
  }

  const title = props.mode === "create" ? "Nuevo usuario" : "Editar usuario";

  return (
    <EditorLayout title={title}>
      {roles.isError ? (
        <p role="alert" className="form-error">{ROLES_LOAD_ERROR}</p>
      ) : props.mode === "create" ? (
        <CreateEditorBody tenantId={tenantId} roles={roles.data ?? []} rolesPending={roles.isPending} onDone={goBack} />
      ) : (
        <EditEditorBody
          tenantId={tenantId}
          actorId={session.data?.id}
          userId={props.userId}
          roles={roles.data ?? []}
          rolesPending={roles.isPending}
          onDone={goBack}
        />
      )}
    </EditorLayout>
  );
}

function EditorLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="users-management" aria-labelledby="user-editor-title">
      <PageHeader
        titleId="user-editor-title"
        title={title}
        breadcrumbs={[
          { label: "Inicio", href: "/dashboard" },
          { label: "Usuarios", href: "/dashboard/users" },
          { label: title },
        ]}
      />
      <section className="management-card">{children}</section>
    </main>
  );
}

function CreateEditorBody(props: {
  tenantId: string | undefined;
  roles: { id: string; name: string }[];
  rolesPending: boolean;
  onDone: () => void;
}) {
  const create = useCreateUser(props.tenantId);
  const submit = async (input: CreateUserInput) => {
    await create.mutateAsync(input);
    props.onDone();
  };

  return (
    <UserForm
      mode="create"
      roles={props.roles}
      isPending={create.isPending || props.rolesPending}
      errorMessage={create.isError ? CREATE_ERROR : undefined}
      onSubmit={submit}
      onCancel={props.onDone}
    />
  );
}

function EditEditorBody(props: {
  tenantId: string | undefined;
  actorId: string | undefined;
  userId: string;
  roles: { id: string; name: string }[];
  rolesPending: boolean;
  onDone: () => void;
}) {
  const target = useUser(props.tenantId, props.userId, true);
  const update = useUpdateUser(props.tenantId);

  if (target.isPending) return <p role="status">Cargando usuario…</p>;
  if (target.isError || !target.data) return <p role="alert" className="form-error">{USER_LOAD_ERROR}</p>;

  const submit = async (input: UpdateUserInput) => {
    await update.mutateAsync({ id: props.userId, input });
    props.onDone();
  };

  return (
    <UserForm
      mode="edit"
      user={target.data}
      roles={props.roles}
      isPending={update.isPending || props.rolesPending}
      isSelf={target.data.id === props.actorId}
      errorMessage={update.isError ? UPDATE_ERROR : undefined}
      onSubmit={submit}
      onCancel={props.onDone}
    />
  );
}
