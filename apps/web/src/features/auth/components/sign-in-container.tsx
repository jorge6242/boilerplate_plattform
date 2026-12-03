"use client";

import { getAppName } from "@/shared/config/app-config";

import { useSignIn } from "../hooks/use-sign-in";
import { SignInForm } from "./sign-in-form";

export function SignInContainer() {
  const { errorMessage, isPending, submit } = useSignIn();

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="sign-in-title">
        <header className="auth-header">
          <p className="eyebrow">{getAppName()}</p>
          <h1 id="sign-in-title">Iniciá sesión</h1>
          <p>Accedé a tu espacio de trabajo.</p>
        </header>
        <SignInForm
          errorMessage={errorMessage}
          isPending={isPending}
          onSubmit={submit}
        />
      </section>
    </main>
  );
}
