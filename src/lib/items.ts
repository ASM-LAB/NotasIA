import { supabase, supabaseConfigurationError } from "./supabase";

export const ITEMS_PAGE_SIZE = 50;

export type ItemCategory = {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export type Item = {
  id: string;
  user_id: string;
  category_id: string;
  title: string;
  details: string | null;
  entry_date: string;
  rating: number | null;
  created_at: string;
  updated_at: string;
};

export type ItemInput = Pick<
  Item,
  "category_id" | "title" | "details" | "entry_date" | "rating"
>;

export type ItemSortDirection = "asc" | "desc";

export type ItemsQuery = {
  categoryId?: string;
  entryDateFrom?: string;
  entryDateTo?: string;
  sortDirection?: ItemSortDirection;
  /** One-based page number. */
  page?: number;
};

export type ItemsPageResult = {
  items: Item[];
  total: number;
  page: number;
  pageSize: typeof ITEMS_PAGE_SIZE;
  totalPages: number;
};

export type ItemsDataErrorCode =
  | "CONFIGURATION"
  | "UNAUTHENTICATED"
  | "INVALID_INPUT"
  | "INVALID_FILTER"
  | "NOT_FOUND"
  | "CONFLICT"
  | "NETWORK"
  | "DATABASE";

export class ItemsDataError extends Error {
  constructor(
    message: string,
    readonly code: ItemsDataErrorCode,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ItemsDataError";
  }
}

function getClient() {
  if (!supabase) {
    throw new ItemsDataError(
      supabaseConfigurationError ?? "Supabase no está configurado.",
      "CONFIGURATION",
    );
  }

  return supabase;
}

async function getUserId(client: ReturnType<typeof getClient>): Promise<string> {
  try {
    const {
      data: { session },
      error,
    } = await client.auth.getSession();

    if (error) {
      throw error;
    }

    if (!session?.user.id) {
      throw new ItemsDataError(
        "Tu sesión ha caducado. Inicia sesión de nuevo para continuar.",
        "UNAUTHENTICATED",
      );
    }

    return session.user.id;
  } catch (error) {
    if (error instanceof ItemsDataError) {
      throw error;
    }

    throw new ItemsDataError(
      "No se pudo comprobar tu sesión. Revisa la conexión e inténtalo de nuevo.",
      "NETWORK",
      { cause: error },
    );
  }
}

function toDataError(
  error: { code?: string; message?: string; details?: string } | null,
  fallback: string,
): ItemsDataError | null {
  if (!error) {
    return null;
  }

  if (error.code === "23505") {
    return new ItemsDataError(
      "Ya existe una clasificación con ese nombre.",
      "CONFLICT",
      { cause: error },
    );
  }

  if (error.code === "23503") {
    const isCategoryDelete =
      error.message?.includes("items_category_owner_fkey") ||
      error.details?.includes("items_category_owner_fkey");

    return new ItemsDataError(
      isCategoryDelete
        ? "No se puede eliminar una clasificación que todavía tiene elementos."
        : "La clasificación seleccionada ya no está disponible. Elige otra e inténtalo de nuevo.",
      "CONFLICT",
      { cause: error },
    );
  }

  if (error.code === "23514") {
    return new ItemsDataError(
      "Algunos datos no cumplen los límites permitidos. Revísalos e inténtalo de nuevo.",
      "INVALID_INPUT",
      { cause: error },
    );
  }

  if (error.code === "42501") {
    return new ItemsDataError(
      "No tienes permiso para realizar esta operación.",
      "DATABASE",
      { cause: error },
    );
  }

  return new ItemsDataError(fallback, "DATABASE", { cause: error });
}

function throwIfDataError(
  error: { code?: string; message?: string; details?: string } | null,
  fallback: string,
): void {
  const dataError = toDataError(error, fallback);
  if (dataError) {
    throw dataError;
  }
}

async function withNetworkFallback<T>(
  fallback: string,
  operation: () => Promise<T>,
): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (error instanceof ItemsDataError) {
      throw error;
    }
    throw new ItemsDataError(fallback, "NETWORK", { cause: error });
  }
}

function normalizeCategoryName(name: string): string {
  const normalized = name.trim();
  if (normalized.length === 0 || normalized.length > 100) {
    throw new ItemsDataError(
      "El nombre de la clasificación debe tener entre 1 y 100 caracteres.",
      "INVALID_INPUT",
    );
  }
  return normalized;
}

function validateItemInput(input: ItemInput): void {
  if (input.title.trim().length === 0 || input.title.length > 200) {
    throw new ItemsDataError(
      "El título debe tener entre 1 y 200 caracteres y no puede estar vacío.",
      "INVALID_INPUT",
    );
  }

  if (input.details !== null && input.details.length > 5000) {
    throw new ItemsDataError(
      "Los detalles no pueden superar los 5000 caracteres.",
      "INVALID_INPUT",
    );
  }

  if (
    input.rating !== null &&
    (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5)
  ) {
    throw new ItemsDataError(
      "La valoración debe estar vacía o ser un número entero del 1 al 5.",
      "INVALID_INPUT",
    );
  }

  if (!isValidDate(input.entry_date)) {
    throw new ItemsDataError(
      "Introduce una fecha válida.",
      "INVALID_INPUT",
    );
  }
}

function isValidDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12) {
    return false;
  }

  const isLeapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ][month - 1];

  return day >= 1 && day <= daysInMonth;
}

function validateDateFilters(query: ItemsQuery): void {
  const { entryDateFrom, entryDateTo } = query;

  if (entryDateFrom && !isValidDate(entryDateFrom)) {
    throw new ItemsDataError(
      "La fecha inicial no es válida.",
      "INVALID_FILTER",
    );
  }
  if (entryDateTo && !isValidDate(entryDateTo)) {
    throw new ItemsDataError(
      "La fecha final no es válida.",
      "INVALID_FILTER",
    );
  }
  if (entryDateFrom && entryDateTo && entryDateFrom > entryDateTo) {
    throw new ItemsDataError(
      "La fecha inicial no puede ser posterior a la fecha final.",
      "INVALID_FILTER",
    );
  }
}

function validatePage(page: number): void {
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new ItemsDataError(
      "El número de página no es válido.",
      "INVALID_FILTER",
    );
  }
}

export async function listItemCategories(): Promise<ItemCategory[]> {
  const client = getClient();
  return withNetworkFallback(
    "No se pudieron cargar las clasificaciones. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { data, error } = await client
        .schema("notas")
        .from("item_categories")
        .select("*")
        .eq("user_id", userId)
        .order("name", { ascending: true });

      throwIfDataError(
        error,
        "No se pudieron cargar las clasificaciones. Revisa la conexión e inténtalo de nuevo.",
      );
      return (data ?? []) as ItemCategory[];
    },
  );
}

export async function countItemsInCategory(categoryId: string): Promise<number> {
  const client = getClient();
  return withNetworkFallback(
    "No se pudo consultar el contenido de la clasificación. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { count, error } = await client
        .schema("notas")
        .from("items")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("category_id", categoryId);

      throwIfDataError(
        error,
        "No se pudo consultar el contenido de la clasificación. Revisa la conexión e inténtalo de nuevo.",
      );
      return count ?? 0;
    },
  );
}

export async function createItemCategory(name: string): Promise<ItemCategory> {
  const normalizedName = normalizeCategoryName(name);
  const client = getClient();
  return withNetworkFallback(
    "No se pudo crear la clasificación. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { data, error } = await client
        .schema("notas")
        .from("item_categories")
        .insert({ user_id: userId, name: normalizedName })
        .select("*")
        .single();

      throwIfDataError(
        error,
        "No se pudo crear la clasificación. Revisa la conexión e inténtalo de nuevo.",
      );
      return data as ItemCategory;
    },
  );
}

export async function renameItemCategory(
  id: string,
  name: string,
): Promise<ItemCategory> {
  const normalizedName = normalizeCategoryName(name);
  const client = getClient();
  return withNetworkFallback(
    "No se pudo renombrar la clasificación. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { data, error } = await client
        .schema("notas")
        .from("item_categories")
        .update({ name: normalizedName })
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();

      throwIfDataError(
        error,
        "No se pudo renombrar la clasificación. Revisa la conexión e inténtalo de nuevo.",
      );
      if (!data) {
        throw new ItemsDataError(
          "La clasificación ya no existe o no está disponible.",
          "NOT_FOUND",
        );
      }
      return data as ItemCategory;
    },
  );
}

export async function deleteItemCategory(id: string): Promise<void> {
  const client = getClient();
  return withNetworkFallback(
    "No se pudo eliminar la clasificación. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { data, error } = await client
        .schema("notas")
        .from("item_categories")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();

      throwIfDataError(
        error,
        "No se pudo eliminar la clasificación. Revisa la conexión e inténtalo de nuevo.",
      );
      if (!data) {
        throw new ItemsDataError(
          "La clasificación ya no existe o no está disponible.",
          "NOT_FOUND",
        );
      }
    },
  );
}

export async function listItems(
  query: ItemsQuery = {},
): Promise<ItemsPageResult> {
  validateDateFilters(query);
  const page = query.page ?? 1;
  validatePage(page);

  const client = getClient();
  const direction = query.sortDirection ?? "desc";
  const ascending = direction === "asc";
  const from = (page - 1) * ITEMS_PAGE_SIZE;
  const to = from + ITEMS_PAGE_SIZE - 1;

  return withNetworkFallback(
    "No se pudieron cargar los elementos. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      let request = client
        .schema("notas")
        .from("items")
        .select("*", { count: "exact" })
        .eq("user_id", userId);

      if (query.categoryId) {
        request = request.eq("category_id", query.categoryId);
      }
      if (query.entryDateFrom) {
        request = request.gte("entry_date", query.entryDateFrom);
      }
      if (query.entryDateTo) {
        request = request.lte("entry_date", query.entryDateTo);
      }

      const { data, error, count } = await request
        .order("entry_date", { ascending })
        .order("created_at", { ascending })
        .order("id", { ascending })
        .range(from, to);

      throwIfDataError(
        error,
        "No se pudieron cargar los elementos. Revisa la conexión e inténtalo de nuevo.",
      );

      const total = count ?? 0;
      return {
        items: (data ?? []) as Item[],
        total,
        page,
        pageSize: ITEMS_PAGE_SIZE,
        totalPages: Math.ceil(total / ITEMS_PAGE_SIZE),
      };
    },
  );
}

export async function createItem(input: ItemInput): Promise<Item> {
  validateItemInput(input);
  const client = getClient();
  return withNetworkFallback(
    "No se pudo guardar el elemento. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { data, error } = await client
        .schema("notas")
        .from("items")
        .insert({ ...input, user_id: userId })
        .select("*")
        .single();

      throwIfDataError(
        error,
        "No se pudo guardar el elemento. Revisa la conexión e inténtalo de nuevo.",
      );
      return data as Item;
    },
  );
}

export async function updateItem(
  id: string,
  input: ItemInput,
): Promise<Item> {
  validateItemInput(input);
  const client = getClient();
  return withNetworkFallback(
    "No se pudo guardar el elemento. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { data, error } = await client
        .schema("notas")
        .from("items")
        .update(input)
        .eq("id", id)
        .eq("user_id", userId)
        .select("*")
        .maybeSingle();

      throwIfDataError(
        error,
        "No se pudo guardar el elemento. Revisa la conexión e inténtalo de nuevo.",
      );
      if (!data) {
        throw new ItemsDataError(
          "El elemento ya no existe. Se conservó el borrador; no se creó otro elemento.",
          "NOT_FOUND",
        );
      }
      return data as Item;
    },
  );
}

export async function deleteItem(id: string): Promise<void> {
  const client = getClient();
  return withNetworkFallback(
    "No se pudo eliminar el elemento. Revisa la conexión e inténtalo de nuevo.",
    async () => {
      const userId = await getUserId(client);
      const { data, error } = await client
        .schema("notas")
        .from("items")
        .delete()
        .eq("id", id)
        .eq("user_id", userId)
        .select("id")
        .maybeSingle();

      throwIfDataError(
        error,
        "No se pudo eliminar el elemento. Revisa la conexión e inténtalo de nuevo.",
      );
      if (!data) {
        throw new ItemsDataError(
          "El elemento ya no existe o no está disponible.",
          "NOT_FOUND",
        );
      }
    },
  );
}
