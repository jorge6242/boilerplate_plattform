"use client";

import { useId } from "react";

import { useDisclosure } from "@/shared/hooks/use-disclosure";

type SidebarUserMenuProps = {
  email: string;
  role: string;
  isSigningOut: boolean;
  onSignOut: () => void;
};

export function SidebarUserMenu({ email, role, isSigningOut, onSignOut }: SidebarUserMenuProps) {
  const { isOpen, toggle, containerRef } = useDisclosure();
  const menuId = useId();

  return (
    <div className="user-menu" ref={containerRef}>
      {isOpen ? (
        <div id={menuId} role="menu" className="user-menu-popover">
          <button
            type="button"
            role="menuitem"
            className="user-menu-item"
            disabled={isSigningOut}
            onClick={onSignOut}
          >
            {isSigningOut ? "Cerrando sesión…" : "Cerrar sesión"}
          </button>
        </div>
      ) : null}
      <button
        type="button"
        className="user-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={toggle}
      >
        <strong>{email}</strong>
        <span>{role}</span>
      </button>
    </div>
  );
}
