import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  countItemsInCategory,
  createItem,
  createItemCategory,
  ITEMS_PAGE_SIZE,
  ItemsDataError,
  listItems,
  type ItemInput,
} from "../../../src/lib/items";

const mocks = vi.hoisted(() => {
  const response = {
    current: {
      data: [] as unknown,
      count: 0 as number | null,
      error: null as { code?: string; message?: string; details?: string } | null,
    },
  };
  const builder: Record<string, any> = {};
  const chainMethods = [
    "select",
    "eq",
    "gte",
    "lte",
    "order",
    "range",
    "insert",
    "update",
    "delete",
    "single",
    "maybeSingle",
  ];

  for (const method of chainMethods) {
    builder[method] = vi.fn(() => builder);
  }
  builder.then = (resolve: (value: unknown) => unknown, reject: (error: unknown) => unknown) =>
    Promise.resolve(response.current).then(resolve, reject);

  const from = vi.fn(() => builder);
  const schema = vi.fn(() => ({ from }));
  const getSession = vi.fn();

  return { builder, from, getSession, response, schema };
});

vi.mock("../../../src/lib/supabase", () => ({
  supabase: {
    auth: { getSession: mocks.getSession },
    schema: mocks.schema,
  },
  supabaseConfigurationError: null,
}));

const userId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const categoryId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

const validItem: ItemInput = {
  category_id: categoryId,
  title: "Un elemento",
  details: null,
  entry_date: "2024-02-29",
  rating: null,
};

describe("items data operations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.response.current = { data: [], count: 0, error: null };
    mocks.getSession.mockResolvedValue({
      data: { session: { user: { id: userId } } },
      error: null,
    });
  });

  it("applies inclusive filters, ascending ordering, and a 50-row server page", async () => {
    const item = {
      id: "item-1",
      user_id: userId,
      category_id: categoryId,
      title: "Libro",
      details: null,
      entry_date: "2026-02-12",
      rating: null,
      created_at: "2026-02-12T10:00:00.000Z",
      updated_at: "2026-02-12T10:00:00.000Z",
    };
    mocks.response.current = { data: [item], count: 101, error: null };

    const result = await listItems({
      categoryId,
      entryDateFrom: "2026-02-01",
      entryDateTo: "2026-02-28",
      sortDirection: "asc",
      page: 2,
    });

    expect(mocks.schema).toHaveBeenCalledWith("notas");
    expect(mocks.from).toHaveBeenCalledWith("items");
    expect(mocks.builder.select).toHaveBeenCalledWith("*", { count: "exact" });
    expect(mocks.builder.eq).toHaveBeenNthCalledWith(1, "user_id", userId);
    expect(mocks.builder.eq).toHaveBeenNthCalledWith(2, "category_id", categoryId);
    expect(mocks.builder.gte).toHaveBeenCalledWith("entry_date", "2026-02-01");
    expect(mocks.builder.lte).toHaveBeenCalledWith("entry_date", "2026-02-28");
    expect(mocks.builder.order).toHaveBeenNthCalledWith(1, "entry_date", {
      ascending: true,
    });
    expect(mocks.builder.order).toHaveBeenNthCalledWith(2, "created_at", {
      ascending: true,
    });
    expect(mocks.builder.range).toHaveBeenCalledWith(ITEMS_PAGE_SIZE, 99);
    expect(result).toMatchObject({
      items: [item],
      total: 101,
      page: 2,
      pageSize: 50,
      totalPages: 3,
    });
  });

  it("defaults to the newest-first first page", async () => {
    mocks.response.current = { data: [], count: 0, error: null };

    const result = await listItems();

    expect(mocks.builder.order).toHaveBeenNthCalledWith(1, "entry_date", {
      ascending: false,
    });
    expect(mocks.builder.order).toHaveBeenNthCalledWith(2, "created_at", {
      ascending: false,
    });
    expect(mocks.builder.order).toHaveBeenNthCalledWith(3, "id", {
      ascending: false,
    });
    expect(mocks.builder.range).toHaveBeenCalledWith(0, 49);
    expect(result).toMatchObject({
      total: 0,
      page: 1,
      pageSize: 50,
      totalPages: 0,
    });
  });

  it("rejects invalid date intervals and page numbers without querying", async () => {
    await expect(
      listItems({
        entryDateFrom: "2026-03-01",
        entryDateTo: "2026-02-28",
      }),
    ).rejects.toMatchObject({ code: "INVALID_FILTER" });

    await expect(listItems({ page: 0 })).rejects.toMatchObject({
      code: "INVALID_FILTER",
    });

    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it.each([
    ["blank title", { ...validItem, title: "   " }],
    ["long title", { ...validItem, title: "t".repeat(201) }],
    ["long details", { ...validItem, details: "d".repeat(5001) }],
    ["invalid rating", { ...validItem, rating: 5.5 }],
    ["invalid date", { ...validItem, entry_date: "2025-02-29" }],
  ])("validates %s before sending a write", async (_label, input) => {
    await expect(createItem(input as ItemInput)).rejects.toBeInstanceOf(
      ItemsDataError,
    );
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("trims category names before insertion", async () => {
    const category = {
      id: categoryId,
      user_id: userId,
      name: "Libros",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    };
    mocks.response.current = { data: category, count: null, error: null };

    await createItemCategory("  Libros  ");

    expect(mocks.from).toHaveBeenCalledWith("item_categories");
    expect(mocks.builder.insert).toHaveBeenCalledWith({
      user_id: userId,
      name: "Libros",
    });
  });

  it("gets category item counts without downloading item rows", async () => {
    mocks.response.current = { data: null, count: 3, error: null };

    await expect(countItemsInCategory(categoryId)).resolves.toBe(3);

    expect(mocks.from).toHaveBeenCalledWith("items");
    expect(mocks.builder.select).toHaveBeenCalledWith("id", {
      count: "exact",
      head: true,
    });
    expect(mocks.builder.eq).toHaveBeenNthCalledWith(1, "user_id", userId);
    expect(mocks.builder.eq).toHaveBeenNthCalledWith(2, "category_id", categoryId);
  });
});
