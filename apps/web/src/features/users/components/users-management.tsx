"use client";

import Link from "next/link";

import { useAuthSession } from "@/features/auth/hooks/use-auth-session";
import { PageHeader } from "@/shared/ui/page-header";
import { Pagination } from "@/shared/ui/pagination";

import { useUsersManagement } from "../hooks/use-users-management";
import { UsersFilters } from "./users-filters";
import { UsersTable } from "./users-table";

const LOAD_ERROR = "No pudimos cargar los usuarios. Intentá nuevamente.";

export function UsersManagement() {
  const session = useAuthSession();
  const permissions = session.data?.permissions ?? [];
  const canRead = permissions.includes("users:read");
  const canWrite = permissions.includes("users:write");
  const management = useUsersManagement({
    tenantId: session.data?.tenantId,
    canRead,
  });

  if (!canRead) {
    return (
      <main className="management-state" role="alert">
        No tenés permiso para ver usuarios.
      </main>
    );
  }

  const page = management.users.data;

  return (
    <main className="users-management" aria-labelledby="users-title">
      <PageHeader
        titleId="users-title"
        title="Usuarios"
        breadcrumbs={[{ label: "Inicio", href: "/dashboard" }, { label: "Usuarios" }]}
        action={
          canWrite ? (
            <Link href="/dashboard/users/new" className="button">
              Nuevo usuario
            </Link>
          ) : null
        }
      />
      <section className="management-card" aria-labelledby="users-list-title">
        <h2 id="users-list-title">Listado</h2>
        <UsersFilters
          search={management.filters.search}
          status={management.filters.status}
          onSearch={management.setSearch}
          onStatusChange={management.setStatus}
        />
        {management.users.isPending ? <p role="status">Cargando usuarios…</p> : null}
        {management.users.isError ? <p role="alert" className="form-error">{LOAD_ERROR}</p> : null}
        {page && !management.users.isError ? (
          <UsersTable users={page.items} canWrite={canWrite} />
        ) : null}
        {page ? (
          <Pagination
            page={page.pagination.page}
            totalPages={page.pagination.totalPages}
            onPageChange={management.setPage}
          />
        ) : null}
      </section>
    </main>
  );
}
