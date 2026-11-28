import { createClient } from "@supabase/supabase-js";

const initialAuthHash =
  typeof window === "undefined" ? "" : window.location.hash.replace(/^#/, "");
const initialAuthParams = new URLSearchParams(initialAuthHash);

export const initialAuthLinkType = initialAuthParams.get("type");
export const initialAuthLinkError =
  initialAuthParams.has("error") || initialAuthParams.has("error_code")
    ? "El enlace de correo no es válido o ha caducado. Puedes solicitar uno nuevo para continuar."
    : null;

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

function getConfigurationError(): string | null {
  if (!supabaseUrl) {
    return "Falta configurar VITE_SUPABASE_URL en el archivo .env.local.";
  }

  if (!supabasePublishableKey) {
    return "Falta configurar VITE_SUPABASE_PUBLISHABLE_KEY en el archivo .env.local.";
  }

  try {
    const url = new URL(supabaseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("Unsupported protocol");
    }
  } catch {
    return "VITE_SUPABASE_URL no es una URL válida. Revisa el valor en .env.local.";
  }

  return null;
}

export const supabaseConfigurationError = getConfigurationError();

export const supabase =
  supabaseConfigurationError === null
    ? createClient(supabaseUrl!, supabasePublishableKey!, {
        auth: {
          persistSession: true,
        },
      })
    : null;
