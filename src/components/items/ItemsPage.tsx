import {
  useEffect,
  useId,
  useState,
  type FormEvent,
} from "react";
import {
  countItemsInCategory,
  deleteItem,
  ItemsDataError,
  ITEMS_PAGE_SIZE,
  listItemCategories,
  listItems,
  type Item,
  type ItemCategory,
  type ItemSortDirection,
  type ItemsPageResult,
  type ItemsQuery,
} from "../../lib/items";
import {
  subscribeToItemsRealtime,
  type ItemsRealtimeState,
} from "../../lib/items-realtime";
import CategoryForm from "./CategoryForm";
import CategoryManager from "./CategoryManager";
import ConfirmActionDialog from "./ConfirmActionDialog";
import ItemForm from "./ItemForm";

type AppliedFilters = Pick<
  ItemsQuery,
  "categoryId" | "entryDateFrom" | "entryDateTo" | "sortDirection"
>;

type FilterDraft = {
  categoryId: string;
  entryDateFrom: string;
  entryDateTo: string;
  sortDirection: ItemSortDirection;
};

type ActiveItemForm =
  | { kind: "create" }
  | { kind: "edit"; item: Item }
  | null;

const EMPTY_FILTERS: FilterDraft = {
  categoryId: "",
  entryDateFrom: "",
  entryDateTo: "",
  sortDirection: "desc",
};

function getUserMessage(error: unknown, fallback: string): string {
  return error instanceof ItemsDataError ? error.message : fallback;
}

function formatEntryDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function ItemsPage() {
  const filterFormId = useId();
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>(
    {},
  );
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [categoryCountsLoading, setCategoryCountsLoading] = useState(false);
  const [categoryCountsError, setCategoryCountsError] = useState("");
  const [categoryRevision, setCategoryRevision] = useState(0);
  const [countRevision, setCountRevision] = useState(0);

  const [itemsPage, setItemsPage] = useState<ItemsPageResult | null>(null);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [itemsError, setItemsError] = useState("");
  const [itemsRevision, setItemsRevision] = useState(0);
  const [appliedFilters, setAppliedFilters] = useState<AppliedFilters>({
    sortDirection: "desc",
  });
  const [filterDraft, setFilterDraft] = useState<FilterDraft>(EMPTY_FILTERS);
  const [filtersVisible, setFiltersVisible] = useState(true);
  const [filterError, setFilterError] = useState("");
  const [page, setPage] = useState(1);

  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [itemForm, setItemForm] = useState<ActiveItemForm>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
  const [realtimeState, setRealtimeState] =
    useState<ItemsRealtimeState>("connecting");
  const [realtimeRevision, setRealtimeRevision] = useState(0);

  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);
  const [itemDeleteError, setItemDeleteError] = useState("");
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    setCategoriesLoading(true);
    setCategoriesError("");

    void listItemCategories()
      .then((nextCategories) => {
        if (isCurrent) {
          setCategories(nextCategories);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setCategoriesError(
            getUserMessage(
              error,
              "No se pudieron cargar las clasificaciones. Revisa la conexión e inténtalo de nuevo.",
            ),
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setCategoriesLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [categoryRevision]);

  useEffect(() => {
    if (categories.length === 0) {
      setCategoryCounts({});
      setCategoryCountsError("");
      setCategoryCountsLoading(false);
      return;
    }

    let isCurrent = true;
    setCategoryCountsLoading(true);
    setCategoryCountsError("");

    void Promise.all(
      categories.map(async (category) => [
        category.id,
        await countItemsInCategory(category.id),
      ] as const),
    )
      .then((entries) => {
        if (isCurrent) {
          setCategoryCounts(Object.fromEntries(entries));
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setCategoryCountsError(
            getUserMessage(
              error,
              "No se pudo verificar el contenido de las clasificaciones. Revisa la conexión e inténtalo de nuevo.",
            ),
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setCategoryCountsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [categories, countRevision]);

  useEffect(() => {
    let isCurrent = true;
    setItemsLoading(true);
    setItemsError("");

    const query: ItemsQuery = {
      ...appliedFilters,
      page,
    };

    void listItems(query)
      .then((nextPage) => {
        if (!isCurrent) return;

        const lastAvailablePage = Math.max(nextPage.totalPages, 1);
        if (page > lastAvailablePage) {
          setPage(lastAvailablePage);
          return;
        }
        setItemsPage(nextPage);
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setItemsError(
            getUserMessage(
              error,
              "No se pudieron cargar los elementos. Revisa la conexión e inténtalo de nuevo.",
            ),
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setItemsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [appliedFilters, itemsRevision, page]);

  useEffect(() => {
    let isCurrent = true;
    let unsubscribe: (() => void) | null = null;
    setRealtimeState("connecting");

    void subscribeToItemsRealtime({
      onChange: () => {
        if (!isCurrent) return;
        setCategoryRevision((revision) => revision + 1);
        setItemsRevision((revision) => revision + 1);
        setCountRevision((revision) => revision + 1);
      },
      onStateChange: (state) => {
        if (!isCurrent) return;
        setRealtimeState(state);
        if (state === "connected") {
          setCategoryRevision((revision) => revision + 1);
          setItemsRevision((revision) => revision + 1);
          setCountRevision((revision) => revision + 1);
        }
      },
    })
      .then((subscription) => {
        if (!isCurrent) {
          subscription.unsubscribe();
          return;
        }
        unsubscribe = subscription.unsubscribe;
      })
      .catch(() => {
        if (isCurrent) {
          setRealtimeState("interrupted");
        }
      });

    return () => {
      isCurrent = false;
      unsubscribe?.();
    };
  }, [realtimeRevision]);

  function handleApplyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilterError("");

    if (
      filterDraft.entryDateFrom &&
      filterDraft.entryDateTo &&
      filterDraft.entryDateFrom > filterDraft.entryDateTo
    ) {
      setFilterError(
        "La fecha inicial no puede ser posterior a la fecha final.",
      );
      return;
    }

    setAppliedFilters({
      categoryId: filterDraft.categoryId || undefined,
      entryDateFrom: filterDraft.entryDateFrom || undefined,
      entryDateTo: filterDraft.entryDateTo || undefined,
      sortDirection: filterDraft.sortDirection,
    });
    setPage(1);
  }

  function handleResetFilters() {
    setFilterError("");
    setFilterDraft(EMPTY_FILTERS);
    setAppliedFilters({ sortDirection: "desc" });
    setPage(1);
  }

  function handleCategoryCreated(category: ItemCategory) {
    setCategories((current) =>
      [...current, category].sort((left, right) =>
        left.name.localeCompare(right.name),
      ),
    );
    setCategoryFormOpen(false);
    setCategoryManagerOpen(true);
  }

  function handleCategoryRenamed(category: ItemCategory) {
    setCategories((current) =>
      current
        .map((currentCategory) =>
          currentCategory.id === category.id ? category : currentCategory,
        )
        .sort((left, right) => left.name.localeCompare(right.name)),
    );
  }

  function handleCategoryDeleted(categoryId: string) {
    const remainingCategories = categories.filter(
      (category) => category.id !== categoryId,
    );
    setCategories(remainingCategories);
    if (remainingCategories.length === 0) {
      setCategoryManagerOpen(false);
    }
    setCategoryCounts((current) => {
      const nextCounts = { ...current };
      delete nextCounts[categoryId];
      return nextCounts;
    });
    setCountRevision((revision) => revision + 1);
    if (filterDraft.categoryId === categoryId) {
      setFilterDraft((current) => ({ ...current, categoryId: "" }));
    }
    setAppliedFilters((current) => ({
      ...current,
      categoryId:
        current.categoryId === categoryId ? undefined : current.categoryId,
    }));
    setPage(1);
  }

  function handleItemSaved() {
    setItemForm(null);
    setItemsRevision((revision) => revision + 1);
    setCountRevision((revision) => revision + 1);
  }

  async function handleConfirmDeleteItem() {
    if (!itemToDelete || isDeletingItem) return;

    setItemDeleteError("");
    setIsDeletingItem(true);
    try {
      await deleteItem(itemToDelete.id);
      setItemToDelete(null);
      setItemsRevision((revision) => revision + 1);
      setCountRevision((revision) => revision + 1);
    } catch (error) {
      setItemDeleteError(
        getUserMessage(
          error,
          "No se pudo eliminar el elemento. Revisa la conexión e inténtalo de nuevo.",
        ),
      );
    } finally {
      setIsDeletingItem(false);
    }
  }

  const hasCategories = categories.length > 0;
  const hasOpenForm = categoryFormOpen || itemForm !== null;
  const categoryNames = new Map(
    categories.map((category) => [category.id, category.name]),
  );
  const currentItems = itemsPage?.items ?? [];
  const totalItems = itemsPage?.total ?? 0;
  const totalPages = itemsPage?.totalPages ?? 0;

  return (
    <main className="mx-auto w-full max-w-5xl min-w-0 px-4 py-8 sm:px-8 sm:py-12">
      <div className="grid min-w-0 gap-6">
        <header className="flex min-w-0 flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
              Tu espacio personal
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
              Elementos
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              Guarda elementos de interés y organízalos por clasificación.
            </p>
          </div>

          <div className="flex min-w-0 flex-wrap gap-3">
            {hasCategories ? (
              <>
                <button
                  className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={hasOpenForm}
                  onClick={() => setItemForm({ kind: "create" })}
                  type="button"
                >
                  Añadir elemento
                </button>
                <button
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                  disabled={hasOpenForm}
                  onClick={() => setCategoryFormOpen(true)}
                  type="button"
                >
                  Nueva clasificación
                </button>
                <button
                  aria-controls="category-manager-panel"
                  aria-expanded={categoryManagerOpen}
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  onClick={() =>
                    setCategoryManagerOpen((isOpen) => !isOpen)
                  }
                  type="button"
                >
                  {categoryManagerOpen
                    ? "Ocultar clasificaciones"
                    : "Gestionar clasificaciones"}
                </button>
              </>
            ) : (
              <button
                className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                onClick={() => setCategoryFormOpen(true)}
                type="button"
              >
                Crear clasificación
              </button>
            )}
          </div>
        </header>

        <div
          aria-live="polite"
          className={`flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border p-3 text-sm ${
            realtimeState === "connected"
              ? "border-teal-200 bg-teal-50 text-teal-950"
              : realtimeState === "interrupted"
                ? "border-amber-300 bg-amber-50 text-amber-950"
                : "border-slate-200 bg-white text-slate-700"
          }`}
          role="status"
        >
          <p>
            {realtimeState === "connected"
              ? "Sincronización en tiempo real activa."
              : realtimeState === "interrupted"
                ? "Sincronización en tiempo real interrumpida. La lectura y escritura siguen disponibles."
                : "Conectando la sincronización en tiempo real…"}
          </p>
          {realtimeState === "interrupted" ? (
            <button
              className="min-h-10 rounded-lg border border-amber-400 bg-white px-3 font-semibold hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-800"
              onClick={() =>
                setRealtimeRevision((revision) => revision + 1)
              }
              type="button"
            >
              Reintentar sincronización
            </button>
          ) : null}
        </div>

        {categoriesError ? (
          <div
            aria-live="polite"
            className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
            role="status"
          >
            <p>{categoriesError}</p>
            <button
              className="min-h-11 rounded-lg border border-rose-300 bg-white px-3 font-semibold hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800"
              onClick={() => setCategoryRevision((revision) => revision + 1)}
              type="button"
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {categoryCountsError ? (
          <div
            aria-live="polite"
            className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
            role="status"
          >
            <p>{categoryCountsError}</p>
            <button
              className="min-h-11 rounded-lg border border-rose-300 bg-white px-3 font-semibold hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800"
              onClick={() => setCountRevision((revision) => revision + 1)}
              type="button"
            >
              Reintentar
            </button>
          </div>
        ) : null}

        {categoryFormOpen ? (
          <CategoryForm
            onCancel={() => setCategoryFormOpen(false)}
            onSaved={handleCategoryCreated}
          />
        ) : null}

        {itemForm ? (
          <ItemForm
            categories={categories}
            item={itemForm.kind === "edit" ? itemForm.item : null}
            onCancel={() => setItemForm(null)}
            onSaved={handleItemSaved}
          />
        ) : null}

        <CategoryManager
          categories={categories}
          countsAvailable={!categoryCountsError}
          countsLoading={categoryCountsLoading}
          isVisible={categoryManagerOpen}
          itemCounts={categoryCounts}
          onCategoryDeleted={handleCategoryDeleted}
          onCategoryRenamed={handleCategoryRenamed}
        />

        {!categoriesLoading && !categoriesError && !hasCategories ? (
          <section
            aria-labelledby="empty-categories-heading"
            className="grid min-w-0 justify-items-start gap-3 rounded-2xl border border-dashed border-teal-900/30 bg-white p-6 sm:p-8"
          >
            <h2
              className="text-xl font-semibold text-slate-950"
              id="empty-categories-heading"
            >
              Empieza creando una clasificación
            </h2>
            <p className="max-w-2xl text-sm leading-6 text-slate-600">
              Las clasificaciones te ayudan a organizar tus elementos. No se
              crea ninguna automáticamente.
            </p>
            <button
              className="min-h-12 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
              onClick={() => setCategoryFormOpen(true)}
              type="button"
            >
              Crear clasificación
            </button>
          </section>
        ) : null}

        {hasCategories ? (
          <>
            <div className="grid min-w-0 gap-3">
              <button
                aria-controls={`${filterFormId}-panel`}
                aria-expanded={filtersVisible}
                className="min-h-11 justify-self-start rounded-xl border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                onClick={() => setFiltersVisible((visible) => !visible)}
                type="button"
              >
                {filtersVisible ? "Ocultar filtros" : "Mostrar filtros"}
              </button>
              <search
                aria-label="Filtrar y ordenar elementos"
                className="block min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                hidden={!filtersVisible}
                id={`${filterFormId}-panel`}
              >
                <form
                  aria-labelledby={`${filterFormId}-heading`}
                  className="grid min-w-0 gap-4"
                  onSubmit={handleApplyFilters}
                >
                  <h2
                    className="text-lg font-semibold text-slate-950"
                    id={`${filterFormId}-heading`}
                  >
                    Filtrar y ordenar
                  </h2>
                  <div className="grid min-w-0 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="grid min-w-0 gap-2">
                      <label
                        className="text-sm font-medium text-slate-800"
                        htmlFor={`${filterFormId}-category`}
                      >
                        Clasificación
                      </label>
                      <select
                        className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
                        id={`${filterFormId}-category`}
                        name="category"
                        onChange={(event) => {
                          const categoryId = event.currentTarget.value;
                          setFilterDraft((current) => ({
                            ...current,
                            categoryId,
                          }));
                        }}
                        value={filterDraft.categoryId}
                      >
                        <option value="">Todas las clasificaciones</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.id}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid min-w-0 gap-2">
                      <label
                        className="text-sm font-medium text-slate-800"
                        htmlFor={`${filterFormId}-from`}
                      >
                        Fecha inicial
                      </label>
                      <input
                        className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
                        id={`${filterFormId}-from`}
                        name="entry_date_from"
                        onChange={(event) => {
                          const entryDateFrom = event.currentTarget.value;
                          setFilterDraft((current) => ({
                            ...current,
                            entryDateFrom,
                          }));
                        }}
                        type="date"
                        value={filterDraft.entryDateFrom}
                      />
                    </div>

                    <div className="grid min-w-0 gap-2">
                      <label
                        className="text-sm font-medium text-slate-800"
                        htmlFor={`${filterFormId}-to`}
                      >
                        Fecha final
                      </label>
                      <input
                        className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
                        id={`${filterFormId}-to`}
                        name="entry_date_to"
                        onChange={(event) => {
                          const entryDateTo = event.currentTarget.value;
                          setFilterDraft((current) => ({
                            ...current,
                            entryDateTo,
                          }));
                        }}
                        type="date"
                        value={filterDraft.entryDateTo}
                      />
                    </div>

                    <div className="grid min-w-0 gap-2">
                      <label
                        className="text-sm font-medium text-slate-800"
                        htmlFor={`${filterFormId}-sort`}
                      >
                        Orden por fecha
                      </label>
                      <select
                        className="min-h-12 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-950 outline-offset-2 focus-visible:outline-2 focus-visible:outline-teal-800"
                        id={`${filterFormId}-sort`}
                        name="sort"
                        onChange={(event) => {
                          const sortDirection = event.currentTarget
                            .value as ItemSortDirection;
                          setFilterDraft((current) => ({
                            ...current,
                            sortDirection,
                          }));
                        }}
                        value={filterDraft.sortDirection}
                      >
                        <option value="desc">Más recientes primero</option>
                        <option value="asc">Más antiguos primero</option>
                      </select>
                    </div>
                  </div>

                  <p
                    aria-atomic="true"
                    aria-live="polite"
                    className="min-h-5 text-sm text-rose-800"
                    role="status"
                  >
                    {filterError ? `Error: ${filterError}` : ""}
                  </p>

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="min-h-11 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                      type="submit"
                    >
                      Aplicar filtros
                    </button>
                    <button
                      className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                      onClick={handleResetFilters}
                      type="button"
                    >
                      Restablecer consulta inicial
                    </button>
                  </div>
                </form>
              </search>
            </div>

            <section
              aria-labelledby="items-results-heading"
              className="grid min-w-0 gap-4"
            >
              <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-2">
                <h2
                  className="text-xl font-semibold text-slate-950"
                  id="items-results-heading"
                >
                  Tus elementos
                </h2>
                <p
                  aria-live="polite"
                  className="text-sm text-slate-600"
                  role="status"
                >
                  {itemsPage
                    ? `${totalItems} ${totalItems === 1 ? "elemento" : "elementos"}`
                    : ""}
                </p>
              </div>

              {itemsError ? (
                <div
                  aria-live="polite"
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
                  role="status"
                >
                  <p>{itemsError}</p>
                  <button
                    className="min-h-11 rounded-lg border border-rose-300 bg-white px-3 font-semibold hover:bg-rose-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800"
                    onClick={() => setItemsRevision((revision) => revision + 1)}
                    type="button"
                  >
                    Reintentar
                  </button>
                </div>
              ) : itemsLoading ? (
                <p aria-live="polite" className="text-sm text-slate-600">
                  Cargando elementos…
                </p>
              ) : itemsPage && currentItems.length > 0 ? (
                <ul className="grid min-w-0 gap-3">
                  {currentItems.map((item) => (
                    <li
                      className="grid min-w-0 gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex sm:items-start sm:justify-between sm:p-6"
                      key={item.id}
                    >
                      <div className="min-w-0 flex-1">
                        <h3 className="break-words text-lg font-semibold text-slate-950">
                          {item.title}
                        </h3>
                        <p className="mt-1 break-words text-sm text-slate-600">
                          {categoryNames.get(item.category_id) ??
                            "Clasificación no disponible"}
                          {" · "}
                          {formatEntryDate(item.entry_date)}
                        </p>
                        {item.details ? (
                          <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                            {item.details}
                          </p>
                        ) : null}
                        {item.rating !== null ? (
                          <p className="mt-2 text-sm font-medium text-slate-700">
                            Valoración: {item.rating} de 5
                          </p>
                        ) : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button
                          aria-label={`Editar ${item.title}`}
                          className="min-h-11 rounded-xl border border-slate-300 px-3 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={hasOpenForm}
                          onClick={() =>
                            setItemForm({ kind: "edit", item })
                          }
                          type="button"
                        >
                          Editar
                        </button>
                        <button
                          aria-label={`Eliminar ${item.title}`}
                          className="min-h-11 rounded-xl border border-rose-300 px-3 font-semibold text-rose-900 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={hasOpenForm}
                          onClick={() => {
                            setItemDeleteError("");
                            setItemToDelete(item);
                          }}
                          type="button"
                        >
                          Eliminar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : itemsPage ? (
                <section className="grid min-w-0 justify-items-start gap-3 rounded-2xl border border-dashed border-slate-300 bg-white p-6">
                  <h3 className="text-lg font-semibold text-slate-950">
                    {totalItems === 0 && page === 1
                      ? "Todavía no hay elementos en esta consulta"
                      : "No se encontraron elementos"}
                  </h3>
                  <p className="text-sm leading-6 text-slate-600">
                    Añade un elemento o cambia los filtros para ver otros
                    resultados.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      className="min-h-11 rounded-xl bg-teal-900 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                      disabled={hasOpenForm}
                      onClick={() => setItemForm({ kind: "create" })}
                      type="button"
                    >
                      Añadir elemento
                    </button>
                    <button
                      className="min-h-11 rounded-xl border border-slate-300 px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                      onClick={handleResetFilters}
                      type="button"
                    >
                      Restablecer consulta inicial
                    </button>
                  </div>
                </section>
              ) : null}

              {itemsPage && totalPages > 1 ? (
                <nav
                  aria-label="Paginación de elementos"
                  className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <p className="text-sm text-slate-700">
                    Página {page} de {totalPages} · hasta {ITEMS_PAGE_SIZE} por
                    página
                  </p>
                  <div className="flex gap-2">
                    <button
                      className="min-h-11 rounded-xl border border-slate-300 px-3 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={page <= 1 || itemsLoading}
                      onClick={() => setPage((current) => current - 1)}
                      type="button"
                    >
                      Anterior
                    </button>
                    <button
                      className="min-h-11 rounded-xl border border-slate-300 px-3 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={page >= totalPages || itemsLoading}
                      onClick={() => setPage((current) => current + 1)}
                      type="button"
                    >
                      Siguiente
                    </button>
                  </div>
                </nav>
              ) : null}
            </section>
          </>
        ) : null}

        {categoriesLoading || (hasCategories && itemsLoading && !itemsPage) ? (
          <p aria-live="polite" className="text-sm text-slate-600">
            Cargando tus elementos…
          </p>
        ) : null}
      </div>

      <ConfirmActionDialog
        busy={isDeletingItem}
        confirmLabel="Eliminar elemento"
        description={
          itemToDelete
            ? `Se eliminará «${itemToDelete.title}». Esta acción no se puede deshacer.`
            : ""
        }
        errorMessage={itemDeleteError}
        onCancel={() => setItemToDelete(null)}
        onConfirm={handleConfirmDeleteItem}
        open={itemToDelete !== null}
        title="¿Eliminar elemento?"
      />
    </main>
  );
}

export default ItemsPage;
