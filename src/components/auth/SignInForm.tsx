import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

type SignInFormProps = {
  onCreateAccount: () => void;
  onRecoverPassword: () => void;
};

function SignInForm({ onCreateAccount, onRecoverPassword }: SignInFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedback("");

    if (!supabase) {
      setFeedback("Falta configurar Supabase. Revisa las instrucciones de configuración.");
      return;
    }

    setIsSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setFeedback(
          "No se pudo iniciar sesión. Comprueba el correo y la contraseña, y confirma tu correo si aún no lo has hecho.",
        );
      }
    } catch {
      setFeedback("No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <form className="grid gap-5" onSubmit={handleSubmit}>
        <div className="grid gap-2">
          <label className="text-sm font-medium text-slate-800" htmlFor="sign-in-email">
            Correo electrónico
          </label>
          <input
            autoComplete="username"
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-teal-800"
            id="sign-in-email"
            name="email"
            onChange={(event) => setEmail(event.target.value)}
            required
            spellCheck={false}
            type="email"
            value={email}
          />
        </div>

        <div className="grid gap-2">
          <label className="text-sm font-medium text-slate-800" htmlFor="sign-in-password">
            Contraseña
          </label>
          <div className="relative">
            <input
              autoComplete="current-password"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 pe-12 text-base text-slate-950 outline-offset-2 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-teal-800"
              id="sign-in-password"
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
          className="min-h-5 text-sm text-rose-800"
        >
          {feedback}
        </p>

        <button
          className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Iniciando sesión…" : "Iniciar sesión"}
        </button>
      </form>

      <p className="mt-5 text-center text-sm">
        <button
          className="rounded font-medium text-teal-900 underline decoration-teal-900/40 underline-offset-4 hover:decoration-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={onRecoverPassword}
          type="button"
        >
          ¿Olvidaste tu contraseña?
        </button>
      </p>

      <p className="mt-4 text-center text-sm text-slate-600">
        ¿Aún no tienes cuenta?{" "}
        <button
          className="rounded font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4 hover:decoration-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={onCreateAccount}
          type="button"
        >
          Regístrate
        </button>
      </p>
    </>
  );
}

export default SignInForm;
