import type { AppSection, SectionId } from "../../lib/navigation";
import { getPathForSection } from "../../lib/navigation";

type SectionPageProps = {
  section: AppSection | null;
};

const sectionDescriptions: Record<SectionId, string> = {
  elementos: "Aquí podrás guardar elementos de interés y organizarlos por clasificación.",
  notas: "Aquí podrás guardar y consultar tus notas personales.",
  tareas: "Aquí podrás crear listas y llevar el seguimiento de tus tareas.",
};

function SectionPage({ section }: SectionPageProps) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-12">
      <section
        aria-labelledby="section-heading"
        className="rounded-3xl border border-white/80 bg-white p-6 shadow-[0_24px_80px_-36px_rgba(15,23,42,0.2)] sm:p-10"
      >
        {section ? (
          <>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
              Tu espacio personal
            </p>
            <h1
              className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl"
              id="section-heading"
            >
              {section.label}
            </h1>
            <p className="mt-5 text-base font-medium text-slate-800">
              Esta sección estará disponible próximamente.
            </p>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              {sectionDescriptions[section.id]}
            </p>
          </>
        ) : (
          <>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
              Tu espacio personal
            </p>
            <h1
              className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl"
              id="section-heading"
            >
              Página no encontrada
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600 sm:text-base">
              No existe una sección para esta dirección.
            </p>
            <a
              className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
              href={getPathForSection("elementos")}
            >
              Volver a Elementos
            </a>
          </>
        )}
      </section>
    </main>
  );
}

export default SectionPage;
