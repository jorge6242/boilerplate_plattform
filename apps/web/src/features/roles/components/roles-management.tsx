"use client";

import Link from "next/link";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";
import { PageHeader } from "@/shared/ui/page-header";

import { useRolesManagement } from "../hooks/use-roles-management";
import { RolesFilter } from "./roles-filter";
import { RolesTable } from "./roles-table";

const LOAD_ERROR = "No pudimos cargar los roles. Intentá nuevamente.";

export function RolesManagement() {
  const session = useAuthSession();
  const permissions = session.data?.permissions ?? [];
  const canRead = permissions.includes("roles:read");
  const canWrite = permissions.includes("roles:write");
  const management = useRolesManagement({
    tenantId: session.data?.tenantId,
    canRead,
  });

  if (!canRead) {
    return (
      <main className="management-state" role="alert">
        No tenés permiso para ver roles.
      </main>
    );
  }

  return (
    <main className="roles-management" aria-labelledby="roles-title">
      <PageHeader
        titleId="roles-title"
        title="Roles"
        breadcrumbs={[{ label: "Inicio", href: "/dashboard" }, { label: "Roles" }]}
        action={
          canWrite ? (
            <Link href="/dashboard/roles/new" className="button">
              Nuevo rol
            </Link>
          ) : null
        }
      />
      <section className="management-card" aria-labelledby="roles-list-title">
        <h2 id="roles-list-title">Listado</h2>
        <RolesFilter status={management.status} onStatusChange={management.setStatus} />
        {management.roles.isPending ? <p role="status">Cargando roles…</p> : null}
        {management.roles.isError ? <p role="alert" className="form-error">{LOAD_ERROR}</p> : null}
        {management.roles.data && !management.roles.isError ? (
          <RolesTable roles={management.roles.data} canWrite={canWrite} />
        ) : null}
      </section>
    </main>
  );
}
