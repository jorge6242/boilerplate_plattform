import type { ReactNode } from "react";

import { AuthBoundary } from "@/features/auth/components/auth-boundary";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  // The cookie can be host-only on a different API host, so this client boundary
  // protects only the UX. NestJS guards remain the security authority.
  return <AuthBoundary>{children}</AuthBoundary>;
}
