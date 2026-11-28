import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { SignInForm } from "./sign-in-form";

describe("SignInForm", () => {
  it("exposes accessible credential fields", () => {
    render(<SignInForm onSubmit={vi.fn()} isPending={false} />);

    expect(screen.getByRole("textbox", { name: /correo electrónico/i })).toHaveAttribute(
      "autocomplete",
      "email",
    );
    expect(screen.getByLabelText(/contraseña/i)).toHaveAttribute(
      "autocomplete",
      "current-password",
    );
  });

  it("validates before submitting and submits normalized values", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<SignInForm onSubmit={onSubmit} isPending={false} />);

    await user.click(screen.getByRole("button", { name: /iniciar sesión/i }));
    expect(await screen.findByText(/ingresá un correo válido/i)).toBeVisible();
    expect(onSubmit).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/correo electrónico/i), "ADMIN@Example.com");
    await user.type(screen.getByLabelText(/contraseña/i), "secret123");
    await user.click(screen.getByRole("button", { name: /iniciar sesión/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      email: "admin@example.com",
      password: "secret123",
    });
  });

  it("disables submission while pending and exposes generic errors", () => {
    render(
      <SignInForm
        onSubmit={vi.fn()}
        isPending
        errorMessage="No pudimos iniciar sesión. Revisá tus datos."
      />,
    );

    expect(screen.getByRole("button", { name: /iniciando sesión/i })).toBeDisabled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "No pudimos iniciar sesión. Revisá tus datos.",
    );
  });
});
