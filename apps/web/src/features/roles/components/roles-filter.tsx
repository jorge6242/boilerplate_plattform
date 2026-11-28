import { Select } from "@/shared/ui/select";

import type { RoleStatus } from "../services/roles.service";

type RolesFilterProps = {
  status: RoleStatus;
  onStatusChange: (status: RoleStatus) => void;
};

export function RolesFilter({ status, onStatusChange }: RolesFilterProps) {
  return (
    <div className="roles-filter">
      <label htmlFor="roles-status">Estado</label>
      <Select
        id="roles-status"
        value={status}
        onChange={(event) => onStatusChange(event.target.value as RoleStatus)}
      >
        <option value="all">Todos</option>
        <option value="active">Activos</option>
        <option value="inactive">Inactivos</option>
      </Select>
    </div>
  );
}
