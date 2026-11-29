import { expect, type Page, type Route } from "@playwright/test";
import type { Item, ItemCategory } from "../../../src/lib/items";

const testEmail = "items@example.test";
const testPassword = "clave-segura-123";
export const ITEMS_TEST_USER_ID = "playwright-items-user";

export type ItemsApiDatabase = {
  categories: ItemCategory[];
  items: Item[];
  failNextWrite: boolean;
};

type ItemsApiSeed = {
  categories?: ItemCategory[];
  items?: Item[];
};

function createUser(email = testEmail) {
  const now = new Date().toISOString();
  return {
    id: ITEMS_TEST_USER_ID,
    aud: "authenticated",
    role: "authenticated",
    email,
    email_confirmed_at: now,
    confirmed_at: now,
    app_metadata: { provider: "email", providers: ["email"] },
    user_metadata: {},
    identities: [],
    created_at: now,
    updated_at: now,
  };
}

function createSession(email = testEmail) {
  return {
    access_token: "playwright-items-access",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "playwright-items-refresh",
    user: createUser(email),
  };
}

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function getEqualFilter(url: URL, name: string): string | undefined {
  return url.searchParams
    .getAll(name)
    .find((filter) => filter.startsWith("eq."))
    ?.slice(3);
}

function getDateFilter(
  url: URL,
  operator: "gte" | "lte",
): string | undefined {
  return url.searchParams
    .getAll("entry_date")
    .find((filter) => filter.startsWith(`${operator}.`))
    ?.slice(operator.length + 1);
}

function filterItems(database: ItemsApiDatabase, url: URL): Item[] {
  const userId = getEqualFilter(url, "user_id");
  const categoryId = getEqualFilter(url, "category_id");
  const startDate = getDateFilter(url, "gte");
  const endDate = getDateFilter(url, "lte");

  return database.items
    .filter((item) => !userId || item.user_id === userId)
    .filter((item) => !categoryId || item.category_id === categoryId)
    .filter((item) => !startDate || item.entry_date >= startDate)
    .filter((item) => !endDate || item.entry_date <= endDate);
}

function sortItems(items: Item[], url: URL): Item[] {
  const isAscending = url.searchParams.get("order")?.startsWith("entry_date.asc");
  return items.sort((left, right) => {
    const comparison =
      left.entry_date.localeCompare(right.entry_date) ||
      left.created_at.localeCompare(right.created_at) ||
      left.id.localeCompare(right.id);
    return isAscending ? comparison : -comparison;
  });
}

function pageRange(route: Route, url: URL): { start: number; end: number } {
  const offset = Number(url.searchParams.get("offset"));
  const limit = Number(url.searchParams.get("limit"));
  if (Number.isFinite(offset) && Number.isFinite(limit) && limit > 0) {
    return { start: offset, end: offset + limit - 1 };
  }

  const rawRange = route.request().headers().range ?? "0-49";
  const normalizedRange = rawRange.includes("=")
    ? rawRange.slice(rawRange.indexOf("=") + 1)
    : rawRange;
  const [start, end] = normalizedRange.split("-").map(Number);
  return {
    start: Number.isFinite(start) ? start : 0,
    end: Number.isFinite(end) ? end : 49,
  };
}

async function failNextWriteIfRequested(
  route: Route,
  database: ItemsApiDatabase,
): Promise<boolean> {
  if (!database.failNextWrite) return false;
  database.failNextWrite = false;
  await fulfillJson(
    route,
    {
      code: "PGRST000",
      details: null,
      hint: null,
      message: "The mocked write failed",
    },
    503,
  );
  return true;
}

async function handleCategories(
  route: Route,
  database: ItemsApiDatabase,
  url: URL,
): Promise<void> {
  const request = route.request();
  const id = getEqualFilter(url, "id");
  const userId = getEqualFilter(url, "user_id") ?? ITEMS_TEST_USER_ID;

  if (request.method() === "GET") {
    const categories = database.categories
      .filter((category) => category.user_id === userId)
      .sort((left, right) => left.name.localeCompare(right.name));
    await fulfillJson(route, categories);
    return;
  }

  if (await failNextWriteIfRequested(route, database)) return;

  if (request.method() === "POST") {
    const input = request.postDataJSON() as { name: string; user_id: string };
    if (
      database.categories.some(
        (category) =>
          category.user_id === input.user_id &&
          category.name.toLocaleLowerCase() === input.name.toLocaleLowerCase(),
      )
    ) {
      await fulfillJson(
        route,
        {
          code: "23505",
          details: null,
          hint: null,
          message: "duplicate key value violates unique constraint",
        },
        409,
      );
      return;
    }
    const now = new Date().toISOString();
    const category: ItemCategory = {
      id: `00000000-0000-4000-8000-${String(database.categories.length + 1).padStart(12, "0")}`,
      user_id: input.user_id,
      name: input.name.trim(),
      created_at: now,
      updated_at: now,
    };
    database.categories.push(category);
    await fulfillJson(route, category, 201);
    return;
  }

  if (request.method() === "PATCH") {
    const input = request.postDataJSON() as { name: string };
    const category = database.categories.find(
      (candidate) => candidate.id === id && candidate.user_id === userId,
    );
    if (!category) {
      await fulfillJson(route, [], 200);
      return;
    }
    category.name = input.name.trim();
    category.updated_at = new Date().toISOString();
    await fulfillJson(route, category);
    return;
  }

  if (request.method() === "DELETE") {
    const category = database.categories.find(
      (candidate) => candidate.id === id && candidate.user_id === userId,
    );
    if (!category) {
      await fulfillJson(route, [], 200);
      return;
    }
    if (database.items.some((item) => item.category_id === category.id)) {
      await fulfillJson(
        route,
        {
          code: "23503",
          details: null,
          hint: null,
          message: "items_category_owner_fkey",
        },
        409,
      );
      return;
    }
    database.categories = database.categories.filter(
      (candidate) => candidate.id !== category.id,
    );
    await fulfillJson(route, { id: category.id });
    return;
  }

  await fulfillJson(route, { message: "Unsupported categories request" }, 404);
}

async function handleItems(
  route: Route,
  database: ItemsApiDatabase,
  url: URL,
): Promise<void> {
  const request = route.request();
  const id = getEqualFilter(url, "id");

  if (request.method() === "HEAD") {
    const count = filterItems(database, url).length;
    await route.fulfill({
      status: 200,
      headers: { "content-range": `*/${count}` },
      body: "",
    });
    return;
  }

  if (request.method() === "GET") {
    const records = sortItems(filterItems(database, url), url);
    const { start, end } = pageRange(route, url);
    const page = records.slice(start, end + 1);
    const contentRange = page.length
      ? `${start}-${start + page.length - 1}/${records.length}`
      : `*/${records.length}`;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "content-range": contentRange },
      body: JSON.stringify(page),
    });
    return;
  }

  if (await failNextWriteIfRequested(route, database)) return;

  if (request.method() === "POST") {
    const input = request.postDataJSON() as Omit<
      Item,
      "id" | "created_at" | "updated_at"
    >;
    if (!database.categories.some((category) => category.id === input.category_id)) {
      await fulfillJson(
        route,
        {
          code: "23503",
          details: null,
          hint: null,
          message: "La clasificación no existe.",
        },
        409,
      );
      return;
    }
    const now = new Date().toISOString();
    const item: Item = {
      ...input,
      id: `10000000-0000-4000-8000-${String(database.items.length + 1).padStart(12, "0")}`,
      created_at: now,
      updated_at: now,
    };
    database.items.push(item);
    await fulfillJson(route, item, 201);
    return;
  }

  if (request.method() === "PATCH") {
    const input = request.postDataJSON() as Partial<Item>;
    const item = database.items.find(
      (candidate) =>
        candidate.id === id && candidate.user_id === ITEMS_TEST_USER_ID,
    );
    if (!item) {
      await fulfillJson(route, [], 200);
      return;
    }
    Object.assign(item, input, { updated_at: new Date().toISOString() });
    await fulfillJson(route, item);
    return;
  }

  if (request.method() === "DELETE") {
    const item = database.items.find(
      (candidate) =>
        candidate.id === id && candidate.user_id === ITEMS_TEST_USER_ID,
    );
    if (!item) {
      await fulfillJson(route, [], 200);
      return;
    }
    database.items = database.items.filter(
      (candidate) => candidate.id !== item.id,
    );
    await fulfillJson(route, { id: item.id });
    return;
  }

  await fulfillJson(route, { message: "Unsupported items request" }, 404);
}

export async function mockItemsApi(
  page: Page,
  seed: ItemsApiSeed = {},
): Promise<{
  database: ItemsApiDatabase;
  signIn: () => Promise<void>;
}> {
  let currentUser = createUser();
  const database: ItemsApiDatabase = {
    categories: [...(seed.categories ?? [])],
    items: [...(seed.items ?? [])],
    failNextWrite: false,
  };

  await page.route("**/auth/v1/**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;

    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204 });
      return;
    }
    if (pathname.endsWith("/token") && request.method() === "POST") {
      const body = request.postDataJSON() as { email?: string };
      currentUser = createUser(body.email);
      await fulfillJson(route, createSession(currentUser.email));
      return;
    }
    if (pathname.endsWith("/user") && request.method() === "GET") {
      await fulfillJson(route, currentUser);
      return;
    }
    if (pathname.endsWith("/logout") && request.method() === "POST") {
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    await fulfillJson(route, { message: "Unexpected mocked Auth request" }, 404);
  });

  await page.route("**/rest/v1/**", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({ status: 204 });
      return;
    }

    const url = new URL(request.url());
    if (url.pathname.endsWith("/item_categories")) {
      await handleCategories(route, database, url);
      return;
    }
    if (url.pathname.endsWith("/items")) {
      await handleItems(route, database, url);
      return;
    }
    await fulfillJson(route, { message: "Unknown mocked Data API table" }, 404);
  });

  await page.routeWebSocket("**/realtime/v1/websocket*", (socket) => {
    socket.close({ code: 4000, reason: "Realtime unavailable in API mock" });
  });

  return {
    database,
    signIn: async () => {
      await page.getByLabel("Correo electrónico").fill(testEmail);
      await page
        .getByLabel("Contraseña", { exact: true })
        .fill(testPassword);
      await page.getByRole("button", { name: "Iniciar sesión" }).click();
      await expect(page.getByText(testEmail)).toBeVisible();
    },
  };
}
