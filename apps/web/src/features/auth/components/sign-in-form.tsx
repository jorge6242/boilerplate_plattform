"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/form-field";
import { Input } from "@/shared/ui/input";

import {
  signInSchema,
  type SignInCredentials,
} from "../schemas/sign-in.schema";

type SignInFormProps = {
  errorMessage?: string;
  isPending: boolean;
  onSubmit: (credentials: SignInCredentials) => void;
};

export function SignInForm({
  errorMessage,
  isPending,
  onSubmit,
}: SignInFormProps) {
  const {
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<SignInCredentials>({ resolver: zodResolver(signInSchema) });

  const submitCredentials = handleSubmit((credentials) => onSubmit(credentials));

  return (
    <form className="sign-in-form" noValidate onSubmit={submitCredentials}>
      <FormField id="email" label="Correo electrónico" error={errors.email?.message}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          {...register("email")}
        />
      </FormField>

      <FormField id="password" label="Contraseña" error={errors.password?.message}>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : undefined}
          {...register("password")}
        />
      </FormField>

      {errorMessage ? <p role="alert" className="form-error">{errorMessage}</p> : null}

      <Button disabled={isPending} type="submit">
        {isPending ? "Iniciando sesión…" : "Iniciar sesión"}
      </Button>
    </form>
  );
}
