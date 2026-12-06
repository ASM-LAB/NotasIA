import {
  BookOpenCheck,
  Lightbulb,
  ListTodo,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import { lazy, Suspense } from "react";
import SectionPage from "./SectionPage";
import {
  getPathForSection,
  sections,
  type AppSection,
  type SectionId,
} from "../../lib/navigation";

const ItemsPage = lazy(() => import("../items/ItemsPage"));

type AppShellProps = {
  activeSection: AppSection | null;
  accountEmail: string | undefined;
  onSignOut: () => void;
  signOutError: string;
};

const sectionIcons: Record<SectionId, LucideIcon> = {
  elementos: Lightbulb,
  notas: BookOpenCheck,
  tareas: ListTodo,
};

function AppShell({
  activeSection,
  accountEmail,
  onSignOut,
  signOutError,
}: AppShellProps) {
  return (
    <div className="min-h-dvh bg-[#f7f7f2] pb-20 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:pb-0">
      <header className="border-b border-slate-200/80 bg-white/80 px-3 py-4 sm:px-8 md:col-span-2">
        <div className="flex min-w-0 items-center justify-between gap-1">
          <a
            aria-label="Notas Inteligentes, ir a Elementos"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-800 sm:gap-3"
            href={getPathForSection("elementos")}
          >
            <span className="grid size-9 place-items-center rounded-2xl bg-teal-900 text-white shadow-sm sm:size-10">
              <BookOpenCheck aria-hidden="true" size={21} strokeWidth={1.8} />
            </span>
            <span className="whitespace-nowrap text-sm font-semibold tracking-tight sm:text-base">
              Notas Inteligentes
            </span>
          </a>

          <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-3">
            <span
              className="min-w-0 max-w-20 truncate text-xs text-slate-600 sm:max-w-60 sm:text-sm"
              title={accountEmail}
            >
              {accountEmail}
            </span>
            <button
              aria-label="Cerrar sesión"
              className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-2 text-sm font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 sm:min-h-10 sm:min-w-0 sm:px-3"
              onClick={onSignOut}
              type="button"
            >
              <LogOut aria-hidden="true" size={17} />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </button>
          </div>
        </div>
        <p
          aria-live="polite"
          className={
            signOutError
              ? "mt-2 text-right text-sm text-rose-800"
              : "sr-only"
          }
        >
          {signOutError}
        </p>
      </header>

      <nav
        aria-label="Navegación principal"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:sticky md:top-0 md:row-start-2 md:col-start-1 md:min-h-[calc(100dvh-5rem)] md:border-t-0 md:border-r md:px-3 md:py-6"
      >
        <ul className="grid grid-cols-3 gap-2 md:grid-cols-1">
          {sections.map(({ id, label }) => {
            const Icon = sectionIcons[id];
            const isCurrent = activeSection?.id === id;

            return (
              <li key={id}>
                <a
                  aria-current={isCurrent ? "page" : undefined}
                  className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-center text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 sm:flex-row sm:gap-2 sm:text-sm md:justify-start md:px-3 ${
                    isCurrent
                      ? "border-teal-900 bg-teal-900 font-semibold text-white shadow-sm"
                      : "border-transparent text-slate-700 hover:bg-teal-50 hover:text-teal-950"
                  }`}
                  href={getPathForSection(id)}
                >
                  <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
                  <span>{label}</span>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      {activeSection?.id === "elementos" ? (
        <Suspense
          fallback={
            <main className="mx-auto w-full max-w-5xl min-w-0 px-4 py-8 sm:px-8 sm:py-12">
              <h1 className="text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                Elementos
              </h1>
              <p aria-live="polite" className="mt-4 text-sm text-slate-600">
                Cargando la sección…
              </p>
            </main>
          }
        >
          <ItemsPage />
        </Suspense>
      ) : (
        <SectionPage section={activeSection} />
      )}
    </div>
  );
}

export default AppShell;
