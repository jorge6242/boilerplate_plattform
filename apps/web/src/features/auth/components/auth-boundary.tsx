"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import { DashboardShell } from "@/features/dashboard/components/dashboard-shell";
import { ApiError } from "@/shared/api/api-error";
import { Button } from "@/shared/ui/button";
import { removeTenantScopedQueries } from "@/shared/query/tenant-cache";

import { useAuthSession } from "../hooks/use-auth-session";
import { useSignOut } from "../hooks/use-sign-out";

type AuthBoundaryProps = { children: ReactNode };

export function AuthBoundary({ children }: AuthBoundaryProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useAuthSession();
  const signOut = useSignOut();
  const authenticationFailed = isAuthenticationFailure(session.error);

  useEffect(() => {
    if (authenticationFailed) {
      removeTenantScopedQueries(queryClient);
      router.replace("/login");
    }
  }, [authenticationFailed, queryClient, router]);

  if (session.isPending || authenticationFailed) {
    return (
      <main className="session-state" role="status" aria-live="polite">
        Verificando tu sesión…
      </main>
    );
  }

  if (session.isError || !session.data) {
    return (
      <main className="session-state" role="alert">
        <p>No pudimos verificar tu sesión.</p>
        <Button type="button" onClick={session.refetch}>
          Reintentar
        </Button>
      </main>
    );
  }

  return (
    <DashboardShell
      principal={session.data}
      isSigningOut={signOut.isPending}
      onSignOut={signOut.signOut}
    >
      {children}
    </DashboardShell>
  );
}

function isAuthenticationFailure(error: Error | null): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}
