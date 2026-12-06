import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { getAppRootUrl } from "../../lib/navigation";

type SignUpFormProps = {
  onReturnToSignIn: () => void;
};

function SignUpForm({ onReturnToSignIn }: SignUpFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [view, setView] = useState<"register" | "resend">("register");
  const [feedback, setFeedback] = useState<{ message: string; kind: "error" | "success" } | null>(
    null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!supabase) {
      setFeedback({
        kind: "error",
        message: "Falta configurar Supabase. Revisa las instrucciones de configuración.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: getAppRootUrl(window.location.origin),
        },
      });

      if (error) {
        setFeedback({
          kind: "error",
          message: "No se pudo crear la cuenta. Comprueba los datos e inténtalo de nuevo.",
        });
        return;
      }

      if (data.session) {
        try {
          const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
          if (signOutError) {
            setFeedback({
              kind: "error",
              message:
                "Supabase creó una sesión sin confirmar el correo y no se pudo cerrar. Activa la confirmación de correo en Auth antes de continuar.",
            });
            return;
          }
        } catch {
          setFeedback({
            kind: "error",
            message:
              "Supabase creó una sesión sin confirmar el correo y no se pudo cerrar. Activa la confirmación de correo en Auth antes de continuar.",
          });
          return;
        }

        setFeedback({
          kind: "error",
          message:
            "Supabase permite iniciar sesión sin confirmar el correo. Activa la confirmación de correo en la configuración de Auth e inténtalo de nuevo.",
        });
        return;
      }

      setFeedback({
        kind: "success",
        message:
          "Te enviamos un correo de confirmación. Ábrelo para activar tu cuenta antes de iniciar sesión.",
      });
      setPassword("");
    } catch {
      setFeedback({
        kind: "error",
        message: "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResendConfirmation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback(null);

    if (!supabase) {
      setFeedback({
        kind: "error",
        message: "Falta configurar Supabase. Revisa las instrucciones de configuración.",
      });
      return;
    }

    setIsResending(true);
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: {
          emailRedirectTo: getAppRootUrl(window.location.origin),
        },
      });

      setFeedback(
        error
          ? {
              kind: "success",
              message:
                "Si hay una confirmación pendiente, enviaremos otro mensaje. Si no llega, espera un minuto e inténtalo de nuevo.",
            }
          : {
              kind: "success",
              message:
                "Si hay una confirmación pendiente, enviaremos otro mensaje. Si no llega, espera un minuto e inténtalo de nuevo.",
            },
      );
    } catch {
      setFeedback({
        kind: "error",
        message: "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.",
      });
    } finally {
      setIsResending(false);
    }
  }

  return (
    <>
      {view === "register" ? (
        <>
          <form className="grid gap-5" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <label className="text-sm font-medium text-slate-800" htmlFor="sign-up-email">
                Correo electrónico
              </label>
              <input
                autoComplete="username"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-teal-800"
                id="sign-up-email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                spellCheck={false}
                type="email"
                value={email}
              />
            </div>

            <div className="grid gap-2">
              <label className="text-sm font-medium text-slate-800" htmlFor="sign-up-password">
                Contraseña
              </label>
              <p className="text-sm leading-5 text-slate-600" id="sign-up-password-hint">
                Usa al menos 8 caracteres.
              </p>
              <div className="relative">
                <input
                  aria-describedby="sign-up-password-hint"
                  autoComplete="new-password"
                  className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 pe-12 text-base text-slate-950 outline-offset-2 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-teal-800"
                  id="sign-up-password"
                  minLength={8}
                  name="password"
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type={showPassword ? "text" : "password"}
                  value={password}
                />
                <button
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  aria-pressed={showPassword}
                  className="absolute inset-y-1 end-1 grid min-h-10 min-w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  onClick={() => setShowPassword((visible) => !visible)}
                  type="button"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" size={18} />
                  ) : (
                    <Eye aria-hidden="true" size={18} />
                  )}
                </button>
              </div>
            </div>

            <p
              aria-atomic="true"
              aria-live="polite"
              className={`min-h-5 text-sm ${feedback?.kind === "error" ? "text-rose-800" : "text-teal-900"}`}
            >
              {feedback?.message ?? ""}
            </p>

            <button
              className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? "Creando cuenta…" : "Crear cuenta"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-600">
            ¿No recibiste el correo de confirmación?{" "}
            <button
              className="rounded font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4 hover:decoration-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
              onClick={() => {
                setFeedback(null);
                setView("resend");
              }}
              type="button"
            >
              Reenviar confirmación
            </button>
          </p>
        </>
      ) : (
        <>
          <p className="mb-6 text-sm leading-6 text-slate-600">
            Escribe el correo con el que te registraste. Si hay una confirmación
            pendiente, enviaremos otro mensaje.
          </p>
          <form className="grid gap-5" onSubmit={handleResendConfirmation}>
            <div className="grid gap-2">
              <label className="text-sm font-medium text-slate-800" htmlFor="resend-email">
                Correo electrónico
              </label>
              <input
                autoComplete="username"
                className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
                id="resend-email"
                name="email"
                onChange={(event) => setEmail(event.target.value)}
                required
                spellCheck={false}
                type="email"
                value={email}
              />
            </div>

            <p
              aria-atomic="true"
              aria-live="polite"
              className={`min-h-10 text-sm leading-5 ${feedback?.kind === "error" ? "text-rose-800" : "text-teal-900"}`}
            >
              {feedback?.message ?? ""}
            </p>

            <button
              className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
              disabled={isResending}
              type="submit"
            >
              {isResending ? "Enviando…" : "Reenviar confirmación"}
            </button>
          </form>
          <p className="mt-6 text-center text-sm">
            <button
              className="rounded font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4 hover:decoration-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
              onClick={() => {
                setFeedback(null);
                setView("register");
              }}
              type="button"
            >
              Volver al registro
            </button>
          </p>
        </>
      )}

      <p className="mt-6 text-center text-sm text-slate-600">
        ¿Ya tienes cuenta?{" "}
        <button
          className="rounded font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4 hover:decoration-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={onReturnToSignIn}
          type="button"
        >
          Inicia sesión
        </button>
      </p>
    </>
  );
}

export default SignUpForm;
