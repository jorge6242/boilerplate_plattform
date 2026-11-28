"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import { signOut as requestSignOut } from "../services/auth.service";

type SignOutState = {
  signOut: () => void;
  isPending: boolean;
};

export function useSignOut(): SignOutState {
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useMutation({
    mutationFn: requestSignOut,
    onSuccess: () => {
      queryClient.clear();
      router.replace("/login");
    },
  });

  return {
    signOut: () => mutation.mutate(),
    isPending: mutation.isPending,
  };
}
