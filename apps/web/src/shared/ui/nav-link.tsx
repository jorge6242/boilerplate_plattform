"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

type NavLinkProps = {
  href: string;
  children: ReactNode;
  exact?: boolean;
};

export function NavLink({ href, children, exact = false }: NavLinkProps) {
  const isActive = isActivePath(usePathname(), href, exact);

  return (
    <Link href={href} className="nav-link" aria-current={isActive ? "page" : undefined}>
      {children}
    </Link>
  );
}

function isActivePath(pathname: string, href: string, exact: boolean): boolean {
  if (pathname === href) return true;
  return !exact && pathname.startsWith(`${href}/`);
}
