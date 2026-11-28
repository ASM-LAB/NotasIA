import { BookOpenCheck, Check, Clock3, Lightbulb, ListTodo } from "lucide-react";
import { supabaseConfigurationError } from "./lib/supabase";
import AuthPage from "./components/auth/AuthPage";

const highlights = [
  { icon: Lightbulb, label: "Ideas que quieres recordar" },
  { icon: BookOpenCheck, label: "Notas para volver a consultar" },
  { icon: ListTodo, label: "Tareas para tener presentes" },
];

function App() {
  if (!supabaseConfigurationError) {
    return <AuthPage />;
  }

  return (
    <div className="min-h-dvh px-4 py-5 sm:px-8 sm:py-8">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        <a
          aria-label="Notas Inteligentes, inicio"
          className="inline-flex items-center gap-3 rounded-xl text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-800"
          href="#inicio"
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

      <main
        className="mx-auto grid w-full max-w-6xl items-center gap-12 py-14 sm:py-20 lg:min-h-[calc(100dvh-6rem)] lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-12"
        id="inicio"
      >
        <section aria-labelledby="welcome-heading" className="max-w-2xl">
          <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-amber-950">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-amber-600" />
            Un lugar para lo importante
          </p>
          <h1
            className="max-w-xl text-pretty text-4xl font-semibold leading-[1.08] tracking-[-0.045em] text-slate-950 sm:text-5xl lg:text-6xl"
            id="welcome-heading"
          >
            Haz espacio para tus ideas.
          </h1>
          <p className="mt-6 max-w-lg text-pretty text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Guarda lo que quieres recordar, organiza tus pendientes y encuentra
            tus apuntes cuando los necesites.
          </p>

          <ul aria-label="Qué puedes organizar" className="mt-9 grid gap-3" role="list">
            {highlights.map(({ icon: Icon, label }) => (
              <li className="flex items-center gap-3 text-sm text-slate-700 sm:text-base" key={label}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-teal-900 shadow-sm ring-1 ring-slate-900/5">
                  <Icon aria-hidden="true" size={16} strokeWidth={1.8} />
                </span>
                {label}
              </li>
            ))}
          </ul>
        </section>

        {supabaseConfigurationError ? (
          <aside
            aria-labelledby="configuration-heading"
            className="mx-auto w-full max-w-md rounded-[1.6rem] border border-amber-200 bg-white p-5 shadow-[0_24px_80px_-36px_rgba(15,23,42,0.28)] sm:rounded-[2rem] sm:p-8 lg:max-w-none"
          >
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-amber-800">
              Configuración necesaria
            </p>
            <h2
              className="mt-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl"
              id="configuration-heading"
            >
              Conecta tu proyecto Supabase
            </h2>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              {supabaseConfigurationError}
            </p>
            <ol
              className="mt-5 grid list-inside list-decimal gap-2 text-sm leading-6 text-slate-700"
              role="list"
            >
              <li>Copia .env.example como .env.local en la raíz del proyecto.</li>
              <li>
                Configura la URL del proyecto y la clave publicable en las
                variables indicadas.
              </li>
              <li>Reinicia el servidor de desarrollo para cargar los cambios.</li>
            </ol>
            <p className="mt-5 text-xs leading-5 text-slate-500">
              Consulta el README para obtener las credenciales. No uses claves
              secretas ni service_role en el navegador.
            </p>
          </aside>
        ) : (
          <aside
            aria-label="Vista previa de tu espacio personal"
            className="relative mx-auto w-full max-w-md lg:max-w-none"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[2rem] bg-amber-200/60 sm:-inset-6 sm:-rotate-3"
            />
            <div className="relative rounded-[1.6rem] border border-white/80 bg-white p-5 shadow-[0_24px_80px_-36px_rgba(15,23,42,0.28)] sm:rounded-[2rem] sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.14em] text-slate-500">
                    Tu próximo capítulo
                  </p>
                  <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
                    Empieza con una idea
                  </h2>
                </div>
                <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-teal-50 text-teal-900">
                  <Lightbulb aria-hidden="true" size={22} strokeWidth={1.7} />
                </span>
              </div>

              <div className="mt-7 rounded-2xl bg-[#f7f7f2] p-4 sm:p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Clock3 aria-hidden="true" size={14} />
                  Un recordatorio para ti
                </div>
                <p className="mt-4 text-base font-medium leading-6 text-slate-800 sm:text-lg">
                  Las buenas ideas merecen un lugar donde quedarse.
                </p>
                <div className="mt-5 flex items-center gap-2 text-sm font-medium text-teal-900">
                  <span className="grid size-5 place-items-center rounded-full bg-teal-900 text-white">
                    <Check aria-hidden="true" size={12} strokeWidth={2.5} />
                  </span>
                  Tu espacio, siempre a mano
                </div>
              </div>

              <p className="mt-5 text-xs leading-5 text-slate-500">
                Un inicio sencillo para organizar lo que importa en tu día a día.
              </p>
            </div>
          </aside>
        )}
      </main>
    </div>
  );
}

export default App;
