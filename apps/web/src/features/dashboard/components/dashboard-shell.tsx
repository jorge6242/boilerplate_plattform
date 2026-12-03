import type { ReactNode } from "react";

import { getAppName } from "@/shared/config/app-config";
import { NavLink } from "@/shared/ui/nav-link";

import type { AuthSession } from "../../auth/services/auth.service";
import { dashboardNavigation, filterNavigation } from "../navigation";
import { SidebarUserMenu } from "./sidebar-user-menu";

type DashboardShellProps = {
  children: ReactNode;
  principal: AuthSession;
  isSigningOut: boolean;
  onSignOut: () => void;
};

export function DashboardShell({
  children,
  principal,
  isSigningOut,
  onSignOut,
}: DashboardShellProps) {
  const items = filterNavigation(dashboardNavigation, principal.permissions);

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <p className="eyebrow sidebar-brand">{getAppName()}</p>
        <nav aria-label="Administración" className="sidebar-nav">
          {items.map(({ href, label, exact }) => (
            <NavLink key={href} href={href} exact={exact}>
              {label}
            </NavLink>
          ))}
        </nav>
        <SidebarUserMenu
          email={principal.email}
          role={principal.role}
          isSigningOut={isSigningOut}
          onSignOut={onSignOut}
        />
      </aside>
      <div className="dashboard-content">{children}</div>
    </div>
  );
}
