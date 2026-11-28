import Link from "next/link";

import type { UserSummary } from "../services/users.service";

type UsersTableProps = {
  users: UserSummary[];
  canWrite: boolean;
};

export function UsersTable({ users, canWrite }: UsersTableProps) {
  if (users.length === 0) {
    return <p className="empty-state">No encontramos usuarios.</p>;
  }

  return (
    <div className="table-scroll">
      <table aria-label="Usuarios" className="users-table">
        <thead>
          <tr>
            <th scope="col">Correo</th>
            <th scope="col">Rol</th>
            <th scope="col">Estado</th>
            {canWrite ? <th scope="col">Acciones</th> : null}
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id}>
              <td>{user.email}</td>
              <td>{user.role.name}</td>
              <td>
                <span className={user.isActive ? "status-active" : "status-inactive"}>
                  {user.isActive ? "Activo" : "Inactivo"}
                </span>
              </td>
              {canWrite ? (
                <td>
                  <Link
                    href={`/dashboard/users/${user.id}`}
                    className="table-action-link"
                    aria-label={`Editar ${user.email}`}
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
