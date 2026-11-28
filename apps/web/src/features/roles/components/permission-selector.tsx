import type { Permission } from "../services/roles.service";

type PermissionSelectorProps = {
  permissions: Permission[];
  selectedIds: string[];
  disabled?: boolean;
  onChange: (permissionIds: string[]) => void;
};

export function PermissionSelector(props: PermissionSelectorProps) {
  const groups = groupPermissions(props.permissions);
  const toggle = (id: string, checked: boolean) => {
    const next = checked
      ? [...props.selectedIds, id]
      : props.selectedIds.filter((selectedId) => selectedId !== id);
    props.onChange(next);
  };

  if (props.permissions.length === 0) {
    return <p className="empty-state">No hay permisos disponibles.</p>;
  }

  return (
    <div className="permission-selector">
      {groups.map(([resource, permissions]) => (
        <fieldset key={resource} disabled={props.disabled}>
          <legend>{resource}</legend>
          {permissions.map((permission) => (
            <label key={permission.id}>
              <input
                type="checkbox"
                checked={props.selectedIds.includes(permission.id)}
                onChange={(event) => toggle(permission.id, event.target.checked)}
              />
              {permission.key}
            </label>
          ))}
        </fieldset>
      ))}
    </div>
  );
}

function groupPermissions(permissions: Permission[]) {
  const groups = new Map<string, Permission[]>();
  permissions.forEach((permission) => {
    groups.set(permission.resource, [...(groups.get(permission.resource) ?? []), permission]);
  });
  return [...groups.entries()];
}
