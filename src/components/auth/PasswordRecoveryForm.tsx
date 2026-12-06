import { useState, type FormEvent } from "react";
import { supabase } from "../../lib/supabase";
import { getAppRootUrl } from "../../lib/navigation";

type PasswordRecoveryFormProps = {
  onReturnToSignIn: () => void;
};

function PasswordRecoveryForm({ onReturnToSignIn }: PasswordRecoveryFormProps) {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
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
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getAppRootUrl(window.location.origin),
      });

      if (error) {
        setFeedback({
          kind: "success",
          message:
            "Si hay una cuenta asociada, enviaremos instrucciones. Si no llega el correo, espera un minuto e inténtalo de nuevo.",
        });
        return;
      }

      setFeedback({
        kind: "success",
        message:
          "Si hay una cuenta asociada, enviaremos instrucciones. Si no llega el correo, espera un minuto e inténtalo de nuevo.",
      });
    } catch {
      setFeedback({
        kind: "error",
        message: "No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <form className="grid gap-5" onSubmit={handleSubmit}>
        <div className="grid gap-2">
          <label className="text-sm font-medium text-slate-800" htmlFor="recovery-email">
            Correo electrónico
          </label>
          <input
            autoComplete="username"
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
            id="recovery-email"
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
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Enviando…" : "Enviar instrucciones"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        ¿Recordaste la contraseña?{" "}
        <button
          className="rounded font-semibold text-teal-900 underline decoration-teal-900/40 underline-offset-4 hover:decoration-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
          onClick={onReturnToSignIn}
          type="button"
        >
          Volver a iniciar sesión
        </button>
      </p>
    </>
  );
}

export default PasswordRecoveryForm;
