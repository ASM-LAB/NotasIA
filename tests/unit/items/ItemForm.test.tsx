import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ItemForm from "../../../src/components/items/ItemForm";

const api = vi.hoisted(() => ({
  createItem: vi.fn(),
  updateItem: vi.fn(),
}));

vi.mock("../../../src/lib/items", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../../src/lib/items")>();
  return {
    ...actual,
    createItem: api.createItem,
    updateItem: api.updateItem,
  };
});

import {
  ItemsDataError,
  type Item,
  type ItemCategory,
} from "../../../src/lib/items";

const category: ItemCategory = {
  id: "11111111-1111-4111-8111-111111111111",
  user_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  name: "Series",
  created_at: "2026-11-29T10:00:00.000Z",
  updated_at: "2026-11-29T10:00:00.000Z",
};

const alternateCategory: ItemCategory = {
  ...category,
  id: "22222222-2222-4222-8222-222222222222",
  name: "Películas",
};

const item: Item = {
  id: "33333333-3333-4333-8333-333333333333",
  user_id: category.user_id,
  category_id: category.id,
  title: "Título original",
  details: "Detalles originales",
  entry_date: "2026-11-20",
  rating: 4,
  created_at: "2026-11-20T10:00:00.000Z",
  updated_at: "2026-11-20T10:00:00.000Z",
};

describe("ItemForm remote changes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.createItem.mockResolvedValue(item);
    api.updateItem.mockResolvedValue(item);
  });

  it("keeps the draft and requires another category if the selected one disappears", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    const onCancel = vi.fn();
    const rendered = render(
      <ItemForm
        categories={[category, alternateCategory]}
        item={item}
        onCancel={onCancel}
        onSaved={onSaved}
      />,
    );

    const titleField = screen.getByLabelText(/Título/);
    await user.clear(titleField);
    await user.type(titleField, "Borrador conservado");

    rendered.rerender(
      <ItemForm
        categories={[alternateCategory]}
        item={{ ...item, title: "Actualización remota" }}
        onCancel={onCancel}
        onSaved={onSaved}
      />,
    );

    expect(titleField).toHaveValue("Borrador conservado");
    expect(
      screen.getByText(
        /La clasificación seleccionada ya no está disponible/,
      ),
    ).toBeVisible();
    expect(screen.getByLabelText(/Clasificación/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await user.selectOptions(
      screen.getByLabelText(/Clasificación/),
      alternateCategory.id,
    );
    expect(titleField).toHaveValue("Borrador conservado");
    expect(screen.queryByText(/ya no está disponible/)).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(api.updateItem).toHaveBeenCalledWith(
      item.id,
      expect.objectContaining({
        category_id: alternateCategory.id,
        title: "Borrador conservado",
      }),
    );
    expect(api.createItem).not.toHaveBeenCalled();
    expect(onSaved).toHaveBeenCalledOnce();
  });

  it("preserves the draft and does not recreate an item deleted remotely", async () => {
    const user = userEvent.setup();
    const onSaved = vi.fn();
    api.updateItem.mockRejectedValue(
      new ItemsDataError(
        "El elemento ya no existe. Se conservó el borrador; no se creó otro elemento.",
        "NOT_FOUND",
      ),
    );
    render(
      <ItemForm
        categories={[category]}
        item={item}
        onCancel={vi.fn()}
        onSaved={onSaved}
      />,
    );

    const titleField = screen.getByLabelText(/Título/);
    await user.clear(titleField);
    await user.type(titleField, "Texto para recuperar");
    await user.click(screen.getByRole("button", { name: "Guardar cambios" }));

    expect(
      await screen.findByText(
        /El elemento ya no existe\. Se conservó el borrador/,
      ),
    ).toBeVisible();
    expect(titleField).toHaveValue("Texto para recuperar");
    expect(api.updateItem).toHaveBeenCalledWith(
      item.id,
      expect.objectContaining({ title: "Texto para recuperar" }),
    );
    expect(api.createItem).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });
});
