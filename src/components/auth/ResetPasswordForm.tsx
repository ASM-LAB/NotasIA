import { Eye, EyeOff } from "lucide-react";
import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";

type ResetPasswordFormProps = {
  onReturnToSignIn: () => void;
  onRequestAnotherLink: () => void;
};

function ResetPasswordForm({
  onReturnToSignIn,
  onRequestAnotherLink,
}: ResetPasswordFormProps) {
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [passwordUpdated, setPasswordUpdated] = useState(false);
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
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        setFeedback(
          "No se pudo cambiar la contraseña. El enlace puede haber caducado; solicita uno nuevo.",
        );
        return;
      }

      setPassword("");
      setPasswordUpdated(true);
    } catch {
      setFeedback("No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (passwordUpdated) {
    return (
      <>
        <p
          aria-atomic="true"
          aria-live="polite"
          className="text-sm leading-6 text-teal-900"
        >
          La contraseña se cambió correctamente. Ya puedes volver a tu cuenta.
        </p>
        <button
          className="mt-6 min-h-12 w-full rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={onReturnToSignIn}
          type="button"
        >
          Continuar
        </button>
      </>
    );
  }

  return (
    <>
      <form className="grid gap-5" onSubmit={handleSubmit}>
        <div className="grid gap-2">
          <label className="text-sm font-medium text-slate-800" htmlFor="reset-password">
            Nueva contraseña
          </label>
          <p className="text-sm leading-5 text-slate-600" id="reset-password-hint">
            Usa al menos 8 caracteres.
          </p>
          <div className="relative">
            <input
              aria-describedby="reset-password-hint"
              autoComplete="new-password"
              className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3.5 pe-12 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
              id="reset-password"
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

        <p aria-atomic="true" aria-live="polite" className="min-h-10 text-sm leading-5 text-rose-800">
          {feedback}
        </p>

        <button
          className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-wait disabled:opacity-70"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Guardando…" : "Guardar contraseña"}
        </button>
      </form>

      {feedback && (
        <p className="mt-5 text-center text-sm text-slate-600">
          <button
            className="rounded font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4 hover:decoration-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
            onClick={onRequestAnotherLink}
            type="button"
          >
            Solicitar otro enlace
          </button>
        </p>
      )}
    </>
  );
}

export default ResetPasswordForm;
