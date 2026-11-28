import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PasswordRecoveryForm from "../../../src/components/auth/PasswordRecoveryForm";
import ResetPasswordForm from "../../../src/components/auth/ResetPasswordForm";
import SignInForm from "../../../src/components/auth/SignInForm";
import SignUpForm from "../../../src/components/auth/SignUpForm";

const { auth } = vi.hoisted(() => ({
  auth: {
    resend: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    signInWithPassword: vi.fn(),
    signOut: vi.fn(),
    signUp: vi.fn(),
    updateUser: vi.fn(),
  },
}));

vi.mock("../../../src/lib/supabase", () => ({
  supabase: { auth },
}));

describe("email and password auth forms", () => {
  beforeEach(() => {
    auth.resend.mockResolvedValue({ error: null });
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    auth.signInWithPassword.mockResolvedValue({ data: { session: null, user: null }, error: null });
    auth.signOut.mockResolvedValue({ error: null });
    auth.signUp.mockResolvedValue({
      data: { session: null, user: { id: "user-1", email: "ana@example.com" } },
      error: null,
    });
    auth.updateUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
  });

  it("tells a new user to confirm their email after registration", async () => {
    const user = userEvent.setup();
    render(<SignUpForm onReturnToSignIn={vi.fn()} />);

    await user.type(screen.getByLabelText("Correo electrónico"), "ana@example.com");
    await user.type(screen.getByLabelText("Contraseña"), "clave-segura-123");
    await user.click(screen.getByRole("button", { name: "Crear cuenta" }));

    expect(auth.signUp).toHaveBeenCalledWith({
      email: "ana@example.com",
      password: "clave-segura-123",
      options: { emailRedirectTo: window.location.origin },
    });
    expect(
      await screen.findByText(/Te enviamos un correo de confirmación/),
    ).toBeInTheDocument();
  });

  it("resends signup confirmation without exposing account lookup errors", async () => {
    const user = userEvent.setup();
    auth.resend.mockResolvedValue({ error: { message: "User not found" } });
    render(<SignUpForm onReturnToSignIn={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Reenviar confirmación" }));
    await user.type(screen.getByLabelText("Correo electrónico"), "ana@example.com");
    await user.click(screen.getByRole("button", { name: "Reenviar confirmación" }));

    expect(auth.resend).toHaveBeenCalledWith({
      type: "signup",
      email: "ana@example.com",
      options: { emailRedirectTo: window.location.origin },
    });
    expect(
      await screen.findByText(
        "Si hay una confirmación pendiente, enviaremos otro mensaje. Si no llega, espera un minuto e inténtalo de nuevo.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("User not found")).not.toBeInTheDocument();
  });

  it("shows a generic sign-in error rather than Supabase details", async () => {
    const user = userEvent.setup();
    auth.signInWithPassword.mockResolvedValue({
      error: { message: "invalid login credentials" },
    });
    render(<SignInForm onCreateAccount={vi.fn()} onRecoverPassword={vi.fn()} />);

    await user.type(screen.getByLabelText("Correo electrónico"), "ana@example.com");
    await user.type(screen.getByLabelText("Contraseña"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));

    expect(
      await screen.findByText(/Comprueba el correo y la contraseña/),
    ).toBeInTheDocument();
    expect(screen.queryByText("invalid login credentials")).not.toBeInTheDocument();
  });

  it("does not reveal whether a recovery email is registered", async () => {
    const user = userEvent.setup();
    auth.resetPasswordForEmail.mockResolvedValue({ error: { message: "User not found" } });
    render(<PasswordRecoveryForm onReturnToSignIn={vi.fn()} />);

    await user.type(screen.getByLabelText("Correo electrónico"), "ana@example.com");
    await user.click(screen.getByRole("button", { name: "Enviar instrucciones" }));

    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith("ana@example.com", {
      redirectTo: window.location.origin,
    });
    expect(
      await screen.findByText(/Si hay una cuenta asociada, enviaremos instrucciones/),
    ).toBeInTheDocument();
    expect(screen.queryByText("User not found")).not.toBeInTheDocument();
  });

  it("updates a password and offers a way to request another link after an error", async () => {
    const user = userEvent.setup();
    const onReturnToSignIn = vi.fn();
    const onRequestAnotherLink = vi.fn();
    const rendered = render(
      <ResetPasswordForm
        onRequestAnotherLink={onRequestAnotherLink}
        onReturnToSignIn={onReturnToSignIn}
      />,
    );

    await user.type(screen.getByLabelText("Nueva contraseña"), "otra-clave-123");
    await user.click(screen.getByRole("button", { name: "Guardar contraseña" }));
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "otra-clave-123" });
    expect(await screen.findByText(/La contraseña se cambió correctamente/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continuar" }));
    expect(onReturnToSignIn).toHaveBeenCalledOnce();

    rendered.unmount();
    auth.updateUser.mockResolvedValueOnce({ error: { message: "otp_expired" } });
    render(
      <ResetPasswordForm
        onRequestAnotherLink={onRequestAnotherLink}
        onReturnToSignIn={onReturnToSignIn}
      />,
    );
    await user.clear(screen.getByLabelText("Nueva contraseña"));
    await user.type(screen.getByLabelText("Nueva contraseña"), "otra-clave-456");
    await user.click(screen.getByRole("button", { name: "Guardar contraseña" }));
    expect(await screen.findByText(/El enlace puede haber caducado/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Solicitar otro enlace" }));
    expect(onRequestAnotherLink).toHaveBeenCalledOnce();
  });
});
