"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { clearIdentityCache } from "@/shared/query/tenant-cache";

import type { SignInCredentials } from "../schemas/sign-in.schema";
import { signIn } from "../services/auth.service";

const SIGN_IN_ERROR =
  "No pudimos iniciar sesión. Revisá tus datos e intentá nuevamente.";

export function useSignIn() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: signIn,
    onSuccess: () => {
      clearIdentityCache(queryClient);
      router.push("/dashboard");
    },
  });

  return {
    submit: (credentials: SignInCredentials) => mutation.mutate(credentials),
    isPending: mutation.isPending,
    errorMessage: mutation.isError ? SIGN_IN_ERROR : undefined,
  };
}
