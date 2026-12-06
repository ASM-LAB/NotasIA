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
import { subscribeToItemsRealtime } from "../../lib/items-realtime";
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

const INITIAL_REALTIME_RETRY_DELAY_MS = 1_000;
const MAX_REALTIME_RETRY_DELAY_MS = 30_000;

function getUserMessage(error: unknown, fallback: string): string {
  return error instanceof ItemsDataError ? error.message : fallback;
}

function formatEntryDate(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "2-digit",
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
  const [managementVisible, setManagementVisible] = useState(false);
  const [filterError, setFilterError] = useState("");
  const [page, setPage] = useState(1);

  const [categoryFormOpen, setCategoryFormOpen] = useState(false);
  const [itemForm, setItemForm] = useState<ActiveItemForm>(null);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);

  const [itemToDelete, setItemToDelete] = useState<Item | null>(null);
  const [itemDeleteError, setItemDeleteError] = useState("");
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [activeItemActionsId, setActiveItemActionsId] = useState<string | null>(
    null,
  );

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
    let retryTimer: number | null = null;
    let retryDelay = INITIAL_REALTIME_RETRY_DELAY_MS;
    let isConnecting = false;

    function scheduleRetry() {
      if (!isCurrent || retryTimer !== null) return;

      retryTimer = window.setTimeout(() => {
        retryTimer = null;
        void connect();
      }, retryDelay);
      retryDelay = Math.min(retryDelay * 2, MAX_REALTIME_RETRY_DELAY_MS);
    }

    async function connect() {
      if (!isCurrent || isConnecting) return;
      isConnecting = true;

      try {
        const subscription = await subscribeToItemsRealtime({
          onChange: () => {
            if (!isCurrent) return;
            setCategoryRevision((revision) => revision + 1);
            setItemsRevision((revision) => revision + 1);
            setCountRevision((revision) => revision + 1);
          },
          onStateChange: (state) => {
            if (!isCurrent || state !== "connected") return;

            retryDelay = INITIAL_REALTIME_RETRY_DELAY_MS;
            setCategoryRevision((revision) => revision + 1);
            setItemsRevision((revision) => revision + 1);
            setCountRevision((revision) => revision + 1);
          },
        });

        if (!isCurrent) {
          subscription.unsubscribe();
        } else {
          unsubscribe = subscription.unsubscribe;
        }
      } catch {
        scheduleRetry();
      } finally {
        isConnecting = false;
      }
    }

    function retryWhenOnline() {
      if (!isCurrent || retryTimer === null) return;
      window.clearTimeout(retryTimer);
      retryTimer = null;
      void connect();
    }

    window.addEventListener("online", retryWhenOnline);
    void connect();

    return () => {
      isCurrent = false;
      window.removeEventListener("online", retryWhenOnline);
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      unsubscribe?.();
    };
  }, []);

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

  function handleCategoryFilter(categoryId: string) {
    if (appliedFilters.categoryId === categoryId) {
      setFilterDraft(EMPTY_FILTERS);
      setAppliedFilters({ sortDirection: "desc" });
      setPage(1);
      setManagementVisible(false);
      return;
    }

    const nextFilters = {
      categoryId,
      sortDirection: "desc" as const,
    };
    setFilterDraft({
      ...EMPTY_FILTERS,
      categoryId,
    });
    setAppliedFilters(nextFilters);
    setPage(1);
    setManagementVisible(false);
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
    setActiveItemActionsId(null);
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

          <div className="flex min-w-0 flex-nowrap gap-2 sm:flex-wrap sm:gap-3">
            <button
              className="min-h-12 whitespace-nowrap rounded-xl bg-teal-900 px-2 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-60 sm:px-4 sm:text-base"
              disabled={hasOpenForm || !hasCategories}
              onClick={() => setItemForm({ kind: "create" })}
              type="button"
            >
              Añadir elementos
            </button>
            <button
              aria-controls="items-management-panel"
              aria-expanded={managementVisible}
              className="min-h-12 whitespace-nowrap rounded-xl border border-slate-300 bg-white px-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 sm:px-4 sm:text-base"
              disabled={categoryFormOpen}
              onClick={() =>
                setManagementVisible((isVisible) => !isVisible)
              }
              type="button"
            >
              Gestionar elementos
            </button>
          </div>
        </header>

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

        {itemForm ? (
          <ItemForm
            categories={categories}
            item={itemForm.kind === "edit" ? itemForm.item : null}
            onCancel={() => setItemForm(null)}
            onSaved={handleItemSaved}
          />
        ) : null}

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
              crea ninguna automáticamente. Abre «Gestionar elementos» para
              crear la primera.
            </p>
          </section>
        ) : null}

        {!hasCategories ? (
          <section
            aria-label="Opciones de gestión de elementos"
            className="grid min-w-0 justify-items-start gap-4"
            hidden={!managementVisible}
            id="items-management-panel"
          >
            <button
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
              disabled={hasOpenForm}
              onClick={() => setCategoryFormOpen(true)}
              type="button"
            >
              Crear clasificación
            </button>
            {categoryFormOpen ? (
              <CategoryForm
                onCancel={() => setCategoryFormOpen(false)}
                onSaved={handleCategoryCreated}
              />
            ) : null}
          </section>
        ) : null}

        {hasCategories ? (
          <>
            <section
              aria-label="Opciones de gestión de elementos"
              className="grid min-w-0 gap-4"
              hidden={!managementVisible}
              id="items-management-panel"
            >
              <div className="flex min-w-0 flex-wrap gap-3">
                <button
                  className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  disabled={hasOpenForm}
                  onClick={() => setCategoryFormOpen(true)}
                  type="button"
                >
                  Nueva clasificación
                </button>
                <button
                  aria-controls="category-manager-panel"
                  aria-expanded={categoryManagerOpen}
                  className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                  onClick={() =>
                    setCategoryManagerOpen((isOpen) => !isOpen)
                  }
                  type="button"
                >
                  {categoryManagerOpen
                    ? "Ocultar clasificaciones"
                    : "Gestionar clasificaciones"}
                </button>
              </div>
              {categoryFormOpen ? (
                <CategoryForm
                  onCancel={() => setCategoryFormOpen(false)}
                  onSaved={handleCategoryCreated}
                />
              ) : null}
              <search
                aria-label="Filtrar y ordenar elementos"
                className="block min-w-0 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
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
              <CategoryManager
                categories={categories}
                countsAvailable={!categoryCountsError}
                countsLoading={categoryCountsLoading}
                isVisible={categoryManagerOpen}
                itemCounts={categoryCounts}
                onCategoryDeleted={handleCategoryDeleted}
                onCategoryRenamed={handleCategoryRenamed}
              />
            </section>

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
                <ul className="min-w-0 divide-y divide-slate-200 rounded-xl border-y border-slate-200 bg-white">
                  {currentItems.map((item) => (
                    <li
                      className="min-w-0 px-3 py-2.5 sm:px-4"
                      data-item-row
                      key={item.id}
                    >
                      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-x-2 gap-y-1">
                        <button
                          aria-expanded={activeItemActionsId === item.id}
                          aria-label={`${item.title}, mostrar acciones`}
                          className="min-h-11 min-w-0 break-words text-left font-semibold text-slate-950 hover:text-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                          disabled={hasOpenForm}
                          onClick={() =>
                            setActiveItemActionsId((currentId) =>
                              currentId === item.id ? null : item.id,
                            )
                          }
                          type="button"
                        >
                          {item.title}
                        </button>
                        <button
                          aria-label={`Filtrar por clasificación ${categoryNames.get(item.category_id) ?? "no disponible"}`}
                          className="min-h-11 max-w-28 min-w-0 truncate text-left text-sm font-medium text-teal-800 underline decoration-teal-300 underline-offset-2 hover:text-teal-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                          onClick={() => handleCategoryFilter(item.category_id)}
                          type="button"
                        >
                          {categoryNames.get(item.category_id) ??
                            "Clasificación no disponible"}
                        </button>
                        <button
                          aria-label={`${item.title}, fecha ${formatEntryDate(item.entry_date)}, mostrar acciones`}
                          className="min-h-11 whitespace-nowrap text-right text-xs text-slate-600 hover:text-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                          disabled={hasOpenForm}
                          onClick={() =>
                            setActiveItemActionsId((currentId) =>
                              currentId === item.id ? null : item.id,
                            )
                          }
                          type="button"
                        >
                          {formatEntryDate(item.entry_date)}
                        </button>
                        {item.details ? (
                          <button
                            aria-label={`${item.title}, detalles, mostrar acciones`}
                            aria-expanded={activeItemActionsId === item.id}
                            className="col-span-3 min-h-11 min-w-0 whitespace-pre-wrap break-words text-left text-sm leading-5 text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"
                            disabled={hasOpenForm}
                            onClick={() =>
                              setActiveItemActionsId((currentId) =>
                                currentId === item.id ? null : item.id,
                              )
                            }
                            type="button"
                          >
                            {item.details}
                            {item.rating !== null ? (
                              <span className="ml-2 font-medium text-slate-700">
                                · Valoración: {item.rating} de 5
                              </span>
                            ) : null}
                          </button>
                        ) : item.rating !== null ? (
                          <span className="col-span-3 text-xs text-slate-600">
                            Valoración {item.rating}/5
                          </span>
                        ) : null}
                        {activeItemActionsId === item.id ? (
                          <div className="col-span-3 flex flex-wrap gap-2 pt-1">
                            <button
                              aria-label={`Editar ${item.title}`}
                              className="min-h-11 rounded-lg border border-slate-300 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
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
                              className="min-h-11 rounded-lg border border-rose-300 px-3 text-sm font-semibold text-rose-900 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-800 disabled:cursor-not-allowed disabled:opacity-60"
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
                        ) : null}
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
