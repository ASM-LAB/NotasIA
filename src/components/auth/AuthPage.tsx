import { BookOpenCheck, CheckCircle2, Lightbulb, LogOut } from "lucide-react";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import PasswordRecoveryForm from "./PasswordRecoveryForm";
import ResetPasswordForm from "./ResetPasswordForm";
import SignInForm from "./SignInForm";
import SignUpForm from "./SignUpForm";
import {
  initialAuthLinkError,
  initialAuthLinkType,
  supabase,
} from "../../lib/supabase";

type AuthMode = "sign-in" | "sign-up" | "recovery" | "reset-password";

function getInitialAuthMode(): AuthMode {
  return initialAuthLinkType === "recovery" ? "reset-password" : "sign-in";
}

function AuthPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [mode, setMode] = useState<AuthMode>(getInitialAuthMode);
  const [signOutError, setSignOutError] = useState("");
  const [authLinkError, setAuthLinkError] = useState(initialAuthLinkError);

  useEffect(() => {
    if (initialAuthLinkError && typeof window !== "undefined") {
      window.history.replaceState(
        window.history.state,
        "",
        `${window.location.pathname}${window.location.search}`,
      );
    }

    if (!supabase) {
      setAuthInitialized(true);
      return;
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setAuthInitialized(true);
      setSignOutError("");
      if (event === "PASSWORD_RECOVERY") {
        setAuthLinkError(null);
        setMode("reset-password");
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  async function handleSignOut() {
    if (!supabase) return;

    setSignOutError("");
    try {
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) {
        setSignOutError("No se pudo cerrar la sesión. Inténtalo de nuevo.");
      }
    } catch {
      setSignOutError("No se pudo cerrar la sesión. Inténtalo de nuevo.");
    }
  }

  const accountEmail = session?.user.email;

  return (
    <div className="min-h-dvh px-4 py-5 sm:px-8 sm:py-8">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        <a
          aria-label="Notas Inteligentes, inicio"
          className="inline-flex items-center gap-3 rounded-xl text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-800"
          href="/"
        >
          <span className="grid size-10 place-items-center rounded-2xl bg-teal-900 text-white shadow-sm">
            <BookOpenCheck aria-hidden="true" size={21} strokeWidth={1.8} />
          </span>
          <span className="text-sm font-semibold tracking-tight sm:text-base">
            Notas Inteligentes
          </span>
        </a>
        <span className="hidden items-center gap-2 rounded-full border border-teal-900/10 bg-white/70 px-3 py-1.5 text-xs font-medium text-teal-950 sm:inline-flex">
          <span aria-hidden="true" className="size-2 rounded-full bg-teal-600" />
          Tu espacio personal
        </span>
      </header>

      <main className="mx-auto grid w-full max-w-6xl items-center gap-10 py-12 sm:py-16 lg:min-h-[calc(100dvh-6rem)] lg:grid-cols-[1fr_0.85fr] lg:gap-16 lg:py-10">
        <section aria-labelledby="auth-intro-heading" className="max-w-xl">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-amber-950">
            <Lightbulb aria-hidden="true" size={14} />
            Un lugar para lo importante
          </p>
          <h1
            className="text-pretty text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-slate-950 sm:text-5xl lg:text-6xl"
            id="auth-intro-heading"
          >
            Haz espacio para tus ideas.
          </h1>
          <p className="mt-6 max-w-lg text-pretty text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Guarda lo que quieres recordar, organiza tus pendientes y encuentra
            tus apuntes cuando los necesites.
          </p>
        </section>

        <section
          aria-labelledby="auth-heading"
          className="mx-auto w-full max-w-lg rounded-[1.6rem] border border-white/80 bg-white p-5 shadow-[0_24px_80px_-36px_rgba(15,23,42,0.28)] sm:rounded-[2rem] sm:p-8"
        >
          {!authInitialized ? (
            <div aria-busy="true" className="grid min-h-48 place-items-center">
              <p className="text-sm text-slate-600">Comprobando tu sesión…</p>
            </div>
          ) : authLinkError ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-800">
                Enlace no válido
              </p>
              <h2
                className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl"
                id="auth-heading"
              >
                El enlace caducó o no funciona
              </h2>
              <p
                aria-live="polite"
                className="mt-3 text-sm leading-6 text-slate-600"
                role="status"
              >
                {authLinkError}
              </p>
              <div className="mt-7 grid gap-3">
                <button
                  className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  onClick={() => {
                    setMode("sign-up");
                    setAuthLinkError(null);
                  }}
                  type="button"
                >
                  Reenviar confirmación
                </button>
                <button
                  className="min-h-12 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  onClick={() => {
                    setMode("recovery");
                    setAuthLinkError(null);
                  }}
                  type="button"
                >
                  Solicitar otro enlace de recuperación
                </button>
                {session ? (
                  <button
                    className="min-h-12 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                    onClick={() => setAuthLinkError(null)}
                    type="button"
                  >
                    Continuar a mi cuenta
                  </button>
                ) : (
                  <button
                    className="min-h-12 rounded-xl px-4 font-semibold text-teal-900 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                    onClick={() => {
                      setMode("sign-in");
                      setAuthLinkError(null);
                    }}
                    type="button"
                  >
                    Volver a iniciar sesión
                  </button>
                )}
              </div>
            </>
          ) : mode === "reset-password" ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
                Recuperación segura
              </p>
              <h2
                className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl"
                id="auth-heading"
              >
                Elige una contraseña nueva
              </h2>
              <p className="mt-3 mb-7 text-sm leading-6 text-slate-600">
                Crea una contraseña de al menos 8 caracteres para volver a tu cuenta.
              </p>
              <ResetPasswordForm
                onRequestAnotherLink={() => {
                  setMode("recovery");
                  setAuthLinkError(null);
                }}
                onReturnToSignIn={() => {
                  setMode("sign-in");
                  setAuthLinkError(null);
                }}
              />
            </>
          ) : session && mode === "sign-in" ? (
            <>
              <div className="grid size-12 place-items-center rounded-2xl bg-teal-50 text-teal-900">
                <CheckCircle2 aria-hidden="true" size={24} />
              </div>
              <h2
                className="mt-5 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl"
                id="auth-heading"
              >
                Bienvenido a tu espacio
              </h2>
              <p className="mt-3 text-sm leading-6 text-slate-600">
                Has iniciado sesión como{" "}
                <span className="break-all font-medium text-slate-900">
                  {accountEmail ?? "tu cuenta"}
                </span>
                .
              </p>
              <p className="mt-4 text-sm leading-6 text-slate-600">
                Tus notas y tareas personales estarán disponibles aquí.
              </p>
              <button
                className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                onClick={handleSignOut}
                type="button"
              >
                <LogOut aria-hidden="true" size={18} />
                Cerrar sesión
              </button>
              <p aria-live="polite" className="mt-3 min-h-5 text-sm text-rose-800">
                {signOutError}
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
                {mode === "sign-in"
                  ? "Qué bueno verte de nuevo"
                  : mode === "sign-up"
                    ? "Empieza aquí"
                    : "Recupera el acceso"}
              </p>
              <h2
                className="mt-2 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl"
                id="auth-heading"
              >
                {mode === "sign-in"
                  ? "Inicia sesión"
                  : mode === "sign-up"
                    ? "Crea tu cuenta"
                    : "Recupera tu contraseña"}
              </h2>
              <p className="mt-3 mb-7 text-sm leading-6 text-slate-600">
                {mode === "sign-in"
                  ? "Accede a tu espacio personal."
                  : mode === "sign-up"
                    ? "Regístrate con tu correo y una contraseña."
                    : "Te enviaremos instrucciones al correo asociado a tu cuenta."}
              </p>

              {mode === "sign-in" ? (
                <SignInForm
                  onCreateAccount={() => {
                    setMode("sign-up");
                    setAuthLinkError(null);
                  }}
                  onRecoverPassword={() => {
                    setMode("recovery");
                    setAuthLinkError(null);
                  }}
                />
              ) : mode === "sign-up" ? (
                <SignUpForm
                  onReturnToSignIn={() => {
                    setMode("sign-in");
                    setAuthLinkError(null);
                  }}
                />
              ) : (
                <PasswordRecoveryForm
                  onReturnToSignIn={() => {
                    setMode("sign-in");
                    setAuthLinkError(null);
                  }}
                />
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default AuthPage;
