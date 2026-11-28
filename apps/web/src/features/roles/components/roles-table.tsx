import Link from "next/link";

import type { RoleSummary } from "../services/roles.service";

type RolesTableProps = {
  roles: RoleSummary[];
  canWrite: boolean;
};

export function RolesTable({ roles, canWrite }: RolesTableProps) {
  if (roles.length === 0) {
    return <p className="empty-state">No encontramos roles.</p>;
  }

  return (
    <div className="table-scroll">
      <table aria-label="Roles" className="users-table">
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Permisos</th>
            <th scope="col">Estado</th>
            {canWrite ? <th scope="col">Acciones</th> : null}
          </tr>
        </thead>
        <tbody>
          {roles.map((role) => (
            <tr key={role.id}>
              <td>{role.name}</td>
              <td>{role.permissions.length} {role.permissions.length === 1 ? "permiso" : "permisos"}</td>
              <td>
                <span className={role.isActive ? "status-active" : "status-inactive"}>
                  {role.isActive ? "Activo" : "Inactivo"}
                </span>
              </td>
              {canWrite ? (
                <td>
                  <Link
                    href={`/dashboard/roles/${role.id}`}
                    className="table-action-link"
                    aria-label={`Editar ${role.name}`}
                  >
                    Editar
                  </Link>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
